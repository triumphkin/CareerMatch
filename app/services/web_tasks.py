"""Durable web queue with synchronous PostgreSQL transactions.

Lock order is session, global admission (submission only), profile, task, run.
Workers commit their claims before doing work. Recovery requires confirmation
that the previous worker stopped. There is no lease-based requeue.
"""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import delete, func, select, text, update

from app.agents.tools import get_candidate_evidence, get_preferences
from app.db.models import CandidateProfileORM, SearchRunORM
from app.db.web_models import (
    WebMutationORM,
    WebSearchTaskORM,
    WebSessionORM,
    WebTaskEventORM,
)
from app.services.web_sessions import SessionAccessError, require_owned_profile
from app.web.contracts import (
    ERROR_MESSAGES,
    TASK_TO_LEGACY,
    TASK_TRANSITIONS,
    TERMINAL_TASKS,
    EventPage,
    EventSummary,
    ProgressEvent,
    SafeError,
    SearchTask,
)

ACTIVE = ("queued", "running", "cancelling")
ADMISSION_LOCK = 0x434D5F5155455545
TERMINAL_EVENTS = {
    "completed": "task_completed",
    "partial": "task_partial",
    "failed": "task_failed",
    "timed_out": "task_timed_out",
    "cancelled": "task_cancelled",
}


class StaleTaskVersion(Exception):
    def __init__(self, code, current_version):
        self.code = code
        self.current_version = current_version


class QueueBusy(Exception):
    def __init__(self, task_id=None):
        self.task_id = task_id


def task_view(task):
    error = (
        SafeError(code=task.error_code, message=ERROR_MESSAGES[task.error_code])
        if task.error_code is not None
        else None
    )
    return SearchTask.model_validate(
        {
            "task_id": task.id,
            "run_id": task.run_id,
            "profile_id": task.profile_id,
            "profile_version": task.input_snapshot["profile_version"],
            "preference_version": task.input_snapshot["preference_version"],
            "status": task.status,
            "legacy_status": TASK_TO_LEGACY[task.status],
            "active_stage": task.active_stage,
            "cancellation_requested": task.cancellation_requested,
            "last_event_seq": task.last_event_seq,
            "created_at": task.created_at.isoformat(),
            "started_at": task.started_at.isoformat() if task.started_at else None,
            "finished_at": task.finished_at.isoformat() if task.finished_at else None,
            "poll_after_ms": None if task.status in TERMINAL_TASKS else 750,
            "error": error,
            "provenance": task.provenance,
        }
    )


def _event(db, task, kind, stage, now, *, reason=None):
    seq = task.last_event_seq + 1
    event = ProgressEvent(
        task_id=task.id,
        run_id=task.run_id,
        seq=seq,
        stage=stage,
        attempt=0,
        kind=kind,
        occurred_at=now.isoformat(),
        duration_ms=0,
        summary=EventSummary(reason_code=reason),
    )
    db.add(
        WebTaskEventORM(task_id=task.id, seq=seq, payload=event.model_dump(mode="json"))
    )
    task.last_event_seq = seq


def _session_tasks(session_id):
    return select(WebSearchTaskORM).where(WebSearchTaskORM.session_id == session_id)


def owned_task(db, session, task_id, *, lock=False):
    query = _session_tasks(session.id).where(WebSearchTaskORM.id == task_id)
    if lock:
        query = query.with_for_update()
    task = db.scalar(query.execution_options(populate_existing=True))
    if task is None:
        raise SessionAccessError("not_found")
    return task


def submit_task(db, session, body, mutation, config, *, fresh=False, client_ip=None):
    if (
        not (fresh or (config.WEB_MODE == "local" and config.WEB_LOCAL_QUEUE_ENABLED))
        or body.source_mode != "synthetic"
    ):
        raise SessionAccessError("execution_disabled")
    require_owned_profile(db, session, body.profile_id)
    # Serialize the count with other submissions. Claims and terminal transitions
    # cannot increase the active count and take no admission lock.
    db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": ADMISSION_LOCK})
    profile = db.scalar(
        select(CandidateProfileORM)
        .where(CandidateProfileORM.id == body.profile_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if not profile.is_confirmed:
        raise SessionAccessError("not_ready")
    if profile.profile_version != body.expected_profile_version:
        raise StaleTaskVersion("profile_version_conflict", profile.profile_version)
    pref = get_preferences(db, profile.id)
    if pref["version"] != body.expected_preference_version:
        raise StaleTaskVersion("version_conflict", pref["version"])
    active = db.scalar(
        _session_tasks(session.id).where(WebSearchTaskORM.status.in_(ACTIVE))
    )
    if active is not None:
        raise QueueBusy(active.id)
    count = db.scalar(
        select(func.count())
        .select_from(WebSearchTaskORM)
        .where(WebSearchTaskORM.status.in_(ACTIVE))
    )
    if count >= config.WEB_TASK_CAPACITY:
        raise QueueBusy()

    now = datetime.now(UTC)
    if session.expires_at <= now:
        raise SessionAccessError("session_expired")
    if fresh:
        from app.services.web_limits import consume_quota

        consume_quota(db, config, "search", session.id, client_ip, now=now)
    run = SearchRunORM(
        run_id=uuid4().hex,
        profile_id=profile.id,
        profile_version=profile.profile_version,
        preference_version=pref["version"],
        query=body.user_query,
        system_variant=body.system_variant,
        status="running",
        used_mock_fallback=not fresh,
    )
    db.add(run)
    db.flush()
    task = WebSearchTaskORM(
        id=uuid4().hex,
        session_id=session.id,
        profile_id=profile.id,
        run_id=run.run_id,
        mutation_id=mutation.id,
        source_mode=body.source_mode,
        status="queued",
        active_stage="queued",
        created_at=now,
        deadline_at=now + timedelta(seconds=body.timeout_seconds),
        cancellation_requested=False,
        last_event_seq=0,
        input_snapshot={
            **body.model_dump(mode="json"),
            "profile_version": profile.profile_version,
            "preference_version": pref["version"],
            "hard_constraints": pref["hard_constraints"],
            "soft_preferences": pref["soft_preferences"],
            "candidate_evidence": get_candidate_evidence(
                db, profile.id, profile.profile_version
            ),
        },
        provenance={
            "source_mode": body.source_mode,
            "execution_mode": "fresh_real" if fresh else "illustrative",
            "model_ids": list(
                dict.fromkeys(
                    [
                        config.CHAT_MODEL_ID,
                        config.CHAT_MODEL_ID_FAST,
                        config.EMBEDDING_MODEL_ID,
                    ]
                )
            )
            if fresh
            else [],
            "used_mock_fallback": not fresh,
            "recording_id": None,
            "recorded_at": None,
        },
    )
    db.add(task)
    db.flush()
    _event(db, task, "task_queued", "queued", now)
    return task


def event_page(db, task, after_seq, *, limit=100):
    if after_seq > task.last_event_seq:
        raise SessionAccessError("invalid_request")
    rows = list(
        db.scalars(
            select(WebTaskEventORM)
            .where(
                WebTaskEventORM.task_id == task.id,
                WebTaskEventORM.seq > after_seq,
            )
            .order_by(WebTaskEventORM.seq)
            .limit(limit + 1)
        )
    )
    return EventPage(
        task_id=task.id,
        after_seq=after_seq,
        events=[ProgressEvent.model_validate(row.payload) for row in rows[:limit]],
        next_after_seq=rows[min(len(rows), limit) - 1].seq if rows else after_seq,
        has_more=len(rows) > limit,
    )


def _finish(db, task, status, now, *, error=None, reason=None):
    if status not in TERMINAL_TASKS or status not in TASK_TRANSITIONS[task.status]:
        raise ValueError("Invalid terminal task transition")
    task.status = status
    task.active_stage = None
    task.finished_at = now
    task.error_code = error
    db.execute(
        update(SearchRunORM)
        .where(SearchRunORM.run_id == task.run_id)
        .values(
            status=TASK_TO_LEGACY[status],
        )
    )
    _event(db, task, TERMINAL_EVENTS[status], "finalizing", now, reason=reason)


def cancel_task(db, task, *, reason="user_cancelled"):
    if task.status == "queued":
        task.cancellation_requested = True
        _finish(db, task, "cancelled", datetime.now(UTC), reason=reason)
    elif task.status == "running":
        task.cancellation_requested = True
        task.status = "cancelling"
    return task


def claim_next_task(db, worker_id: str):
    """Take one unlocked session/task, or expire one overdue task, per transaction."""
    task_ref = db.execute(
        select(WebSearchTaskORM.session_id, WebSearchTaskORM.id)
        .join(WebSessionORM, WebSessionORM.id == WebSearchTaskORM.session_id)
        .where(
            WebSearchTaskORM.status == "queued",
            WebSessionORM.revoked_at.is_(None),
            WebSessionORM.expires_at > func.clock_timestamp(),
        )
        .order_by(WebSearchTaskORM.created_at, WebSearchTaskORM.id)
        .limit(1)
        .with_for_update(of=WebSessionORM, skip_locked=True)
    ).one_or_none()
    if task_ref is None:
        return None
    task = db.scalar(
        select(WebSearchTaskORM)
        .where(WebSearchTaskORM.id == task_ref.id, WebSearchTaskORM.status == "queued")
        .with_for_update(skip_locked=True)
        .execution_options(populate_existing=True)
    )
    if task is None:
        return None
    now = datetime.now(UTC)
    if task.deadline_at <= now:
        _finish(
            db,
            task,
            "timed_out",
            now,
            error="deadline_exceeded",
            reason="deadline_exceeded",
        )
        return None
    task.status, task.active_stage = "running", "discovery"
    task.worker_id, task.started_at = worker_id, now
    _event(db, task, "task_started", "discovery", now)
    db.flush()
    return task


def reconcile_stopped_worker(db, session_id: str, task_id: str, worker_id: str):
    """Call only after the named worker has stopped and cannot publish results."""
    db.execute(
        select(WebSessionORM.id).where(WebSessionORM.id == session_id).with_for_update()
    )
    task = db.scalar(
        _session_tasks(session_id)
        .where(
            WebSearchTaskORM.id == task_id,
            WebSearchTaskORM.worker_id == worker_id,
        )
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if task is None or task.status not in ("running", "cancelling"):
        return False
    _finish(
        db,
        task,
        "failed",
        datetime.now(UTC),
        error="worker_interrupted",
        reason="worker_interrupted",
    )
    db.flush()
    return True


class QueuedTaskLifecycle:
    """F07 can cancel queued tasks and request stop of running work."""

    supports_paid_work = False

    def request_stop(self, db, session_id):
        tasks = list(
            db.scalars(
                _session_tasks(session_id)
                .where(WebSearchTaskORM.status.in_(ACTIVE))
                .with_for_update()
            )
        )
        for task in tasks:
            cancel_task(db, task, reason="session_deleted")
        db.flush()

    def is_drained(self, db, session_id):
        return (
            db.scalar(
                select(func.count())
                .select_from(WebSearchTaskORM)
                .where(
                    WebSearchTaskORM.session_id == session_id,
                    WebSearchTaskORM.status.in_(ACTIVE),
                )
            )
            == 0
        )

    def delete_private_data(self, db, session_id):
        db.execute(
            delete(WebMutationORM).where(WebMutationORM.session_id == session_id)
        )
