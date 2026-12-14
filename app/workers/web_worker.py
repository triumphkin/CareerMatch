"""Run one web worker with `uv run python -m app.workers.web_worker`.

Deploy stop-before-start. The lock lives on a dedicated connection and is never
returned to a pool. Children are read-only and die with the worker on Linux.
Operating limits default to 8 searches and 4 extractions per UTC day globally.
One search can make up to eight model calls and one extraction up to one; each
request also has a token cap and one attempt. Count caps do not bound invoices:
monitor provider usage and set an account budget where supported. Disable fresh
admission with WEB_PAID_WORK_ENABLED=false. Stop the worker to stop active work.
"""

from dataclasses import dataclass
from datetime import UTC, datetime
from time import monotonic, sleep
from uuid import uuid4

from sqlalchemy import create_engine, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from app.config import settings
from app.db.models import SearchRunORM
from app.db.web_models import (
    WebRunSnapshotORM,
    WebSearchTaskORM,
    WebSessionORM,
    WebWorkerStateORM,
)
from app.services.web_execution import (
    BoundedWorkLifecycle,
    ExecutionFailure,
    WorkRef,
    _search_child,
    fresh_configured,
    run_child,
    stop_overdue_extractions,
)
from app.services.web_limits import WORKER_LOCK, prune_old_quotas
from app.services.web_progress import (
    evidence_snapshot,
    locked_work,
    publish_progress,
    trace_snapshot,
)
from app.services.web_sessions import cleanup_expired_sessions, finish_deletion
from app.services.web_tasks import _finish, claim_next_task, reconcile_stopped_worker
from app.web.contracts import SearchResult
from scripts.check_db_baseline import assert_migration_ready


class OwnershipLost(RuntimeError):
    pass


@dataclass(frozen=True)
class Claim:
    ref: WorkRef
    run_id: str
    deadline_at: datetime
    inputs: dict
    fresh: bool


def claim_work(db, worker_id):
    task = claim_next_task(db, worker_id)
    if task is None:
        return None
    return Claim(
        WorkRef(task.session_id, task.id, worker_id),
        task.run_id,
        task.deadline_at,
        task.input_snapshot,
        not task.provenance["used_mock_fallback"],
    )


def finish_search(db, ref, output=None, *, error=None):
    session, task = locked_work(db, ref)
    if task is None or task.status not in {"running", "cancelling"}:
        return False
    now = datetime.now(UTC)
    resolved = output
    if task.cancellation_requested or session.revoked_at or session.expires_at <= now:
        if task.status == "running":
            task.status = "cancelling"
        task.cancellation_requested = True
        _finish(
            db,
            task,
            "cancelled",
            now,
            reason="session_deleted" if session.revoked_at else "user_cancelled",
        )
        resolved = None
    elif task.deadline_at <= now or error == "deadline_exceeded":
        _finish(
            db,
            task,
            "timed_out",
            now,
            error="deadline_exceeded",
            reason="deadline_exceeded",
        )
        resolved = None
    elif output is None:
        code = (
            error
            if error in {"provider_unavailable", "worker_interrupted"}
            else "internal_error"
        )
        _finish(
            db,
            task,
            "failed",
            now,
            error=code,
            reason=code if code != "internal_error" else None,
        )
    else:
        values = output["values"]
        # The legacy graph may report semantic rejections without a failed
        # deterministic gate. The web contract cannot label those as hard fails.
        values["rejected_counterfactuals"] = [
            item
            for item in values["rejected_counterfactuals"]
            if item["failed_constraints"]
        ]
        state = values["status"]
        if values["used_mock_fallback"] != task.provenance["used_mock_fallback"]:
            raise ValueError("Result provider disagrees with admitted provenance")
        _finish(
            db,
            task,
            state,
            now,
            error="provider_unavailable" if state == "failed" else None,
        )
        db.execute(
            update(SearchRunORM)
            .where(SearchRunORM.run_id == task.run_id)
            .values(**values)
        )
    receipts = resolved["receipts"] if resolved else None
    complete = bool(
        resolved
        and not resolved["stopped"]
        and receipts is not None
        and len(receipts) >= resolved["attempts"]
    )
    if resolved:
        run = db.get(SearchRunORM, task.run_id, populate_existing=True)
        SearchResult.model_validate(
            {
                **{
                    column.name: getattr(run, column.name)
                    for column in SearchRunORM.__table__.columns
                },
                "created_at": run.created_at.isoformat(),
                "task_id": task.id,
                "provenance": task.provenance,
                "usage_complete": complete,
                "total_tokens": run.total_tokens if complete else None,
                "estimated_cost_usd": run.estimated_cost_usd if complete else None,
            }
        )
    evidence = (
        evidence_snapshot(task, resolved["inputs"], resolved["corpus_sha256"])
        if resolved
        else None
    )
    db.add(
        WebRunSnapshotORM(
            run_id=task.run_id,
            task_id=task.id,
            provenance=task.provenance,
            evidence=evidence,
            trace=trace_snapshot(db, task),
            usage_receipts=receipts,
            usage_complete=complete,
        )
    )
    return True


class Worker:
    def __init__(self, config):
        self.config = config
        self.id = uuid4().hex
        self.lifecycle = BoundedWorkLifecycle()
        db_options = {
            "connect_timeout": 3,
            "options": "-c statement_timeout=2500 -c lock_timeout=2000",
        }
        self.engine = create_engine(
            config.DATABASE_URL, connect_args=db_options, hide_parameters=True
        )
        self.lock_engine = create_engine(
            config.DATABASE_URL,
            poolclass=NullPool,
            connect_args=db_options,
            hide_parameters=True,
        )
        self.owner = None
        self._quota_day = None
        self._published_at = float("-inf")
        self._backend_pid = None

    def __enter__(self):
        self.owner = self.lock_engine.connect()
        try:
            if not self.owner.scalar(
                text("SELECT pg_try_advisory_lock(:key)"), {"key": WORKER_LOCK}
            ):
                raise OwnershipLost("A web worker already owns this database")
            self._backend_pid = self.owner.scalar(text("SELECT pg_backend_pid()"))
            self.owner.commit()
            with self.engine.connect() as connection:
                assert_migration_ready(connection)
            self.recover()
            self.heartbeat()
            return self
        except BaseException:
            self.__exit__()
            raise

    def __exit__(self, *_):
        if self.owner is not None:
            self.owner.close()
            self.owner = None
        self.engine.dispose()
        self.lock_engine.dispose()

    def check_owner(self):
        # No automatic reconnect: an invalidated connection has lost its lock.
        if self.owner is None or self.owner.closed or self.owner.invalidated:
            raise OwnershipLost("Worker ownership connection is unavailable")
        try:
            self.owner.execute(text("SELECT 1"))
            self.owner.commit()
        except SQLAlchemyError:
            raise OwnershipLost("Worker ownership connection was lost") from None

    def heartbeat(self):
        self.check_owner()
        now = monotonic()
        if now - self._published_at < 1:
            return
        stamp = insert(WebWorkerStateORM).values(
            name="search",
            worker_id=self.id,
            polled_at=datetime.now(UTC),
            paid_ready=fresh_configured(self.config),
            backend_pid=self._backend_pid,
        )
        self.owner.execute(
            stamp.on_conflict_do_update(
                index_elements=["name"],
                set_={
                    "worker_id": stamp.excluded.worker_id,
                    "polled_at": stamp.excluded.polled_at,
                    "paid_ready": stamp.excluded.paid_ready,
                    "backend_pid": stamp.excluded.backend_pid,
                },
            )
        )
        self.owner.commit()
        self._published_at = now

    def recover(self):
        # The deploy supervisor stops the old worker before replacement. Even if
        # its DB connection alone failed, its read-only child cannot publish.
        with Session(self.engine) as db:
            abandoned = db.execute(
                select(
                    WebSearchTaskORM.session_id,
                    WebSearchTaskORM.id,
                    WebSearchTaskORM.worker_id,
                ).where(WebSearchTaskORM.status.in_(("running", "cancelling")))
            ).all()
        for session_id, task_id, worker_id in abandoned:
            self.check_owner()
            with Session(self.engine) as db, db.begin():
                reconcile_stopped_worker(db, session_id, task_id, worker_id)
        self.cleanup()

    def cleanup(self):
        self.check_owner()
        now = datetime.now(UTC)
        if self._quota_day != now.date():
            with Session(self.owner) as db, db.begin():
                prune_old_quotas(db, now)
            self._quota_day = now.date()
        with Session(self.owner) as db, db.begin():
            stop_overdue_extractions(db, now)
        with Session(self.engine) as db:
            cleanup_expired_sessions(db, self.config, self.lifecycle)
            pending = list(
                db.scalars(
                    select(WebSessionORM.id)
                    .where(
                        WebSessionORM.deletion_requested_at.is_not(None),
                        WebSessionORM.deleted_at.is_(None),
                    )
                    .limit(100)
                )
            )
            db.rollback()
            for session_id in pending:
                finish_deletion(db, session_id, self.lifecycle)

    def poll(self, *, child=_search_child):
        self.heartbeat()
        with Session(self.owner) as db, db.begin():
            claim = claim_work(db, self.id)
        if claim is None:
            return False

        def check():
            self.heartbeat()
            with Session(self.engine) as db:
                active = db.scalar(
                    select(WebSearchTaskORM.id)
                    .join(
                        WebSessionORM, WebSessionORM.id == WebSearchTaskORM.session_id
                    )
                    .where(
                        WebSearchTaskORM.id == claim.ref.task_id,
                        WebSearchTaskORM.status == "running",
                        WebSessionORM.revoked_at.is_(None),
                        WebSessionORM.expires_at > text("clock_timestamp()"),
                    )
                )
                if active is None:
                    raise ExecutionFailure("worker_interrupted")

        def on_progress(events):
            try:
                self.check_owner()
                with Session(self.owner) as db, db.begin():
                    if not publish_progress(db, claim.ref, events):
                        raise ExecutionFailure("worker_interrupted")
            except (SQLAlchemyError, ValueError):
                # Failed observability is a failed run, never fabricated progress.
                raise ExecutionFailure("internal_error") from None

        output, error = None, None
        try:
            if claim.fresh and not fresh_configured(self.config):
                raise ExecutionFailure("provider_unavailable")
            config = (
                self.config
                if claim.fresh
                else self.config.model_copy(update={"GEMINI_API_KEY": ""})
            )
            remaining = (claim.deadline_at - datetime.now(UTC)).total_seconds()
            output = run_child(
                child,
                (config.model_dump(), claim.run_id, claim.inputs, remaining),
                remaining,
                on_poll=check,
                on_progress=on_progress,
            )
        except ExecutionFailure as exc:
            error = exc.code
        self.check_owner()
        try:
            with Session(self.owner) as db, db.begin():
                finish_search(db, claim.ref, output, error=error)
        except ValueError:
            self.check_owner()
            with Session(self.owner) as db, db.begin():
                finish_search(db, claim.ref, error="internal_error")
        self.cleanup()
        return True


def main():
    with Worker(settings) as worker:
        while True:
            if not worker.poll():
                worker.cleanup()
                sleep(0.5)


if __name__ == "__main__":
    main()
