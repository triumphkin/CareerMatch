"""Synchronous session transactions and a fail-closed work-lifecycle boundary.

Every resource operation must lock/authenticate its session first and retain that
lock through publication. Deletion uses the same lock, then commits revocation
before trying to drain work. F07/F08 must implement this protocol for ALL work,
including extraction; it must not infer drain merely from a cancellation request.
"""

import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta
from typing import Protocol
from uuid import uuid4

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db.models import (
    CandidateEvidenceORM,
    CandidateProfileORM,
    PreferenceORM,
    SearchRunORM,
    TraceORM,
)
from app.db.web_models import (
    WebExtractionORM,
    WebMutationORM,
    WebProfileOwnershipORM,
    WebSearchTaskORM,
    WebSessionORM,
)
from app.web.contracts import DeletionStatus, SessionView


class SessionAccessError(Exception):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


class SessionWorkLifecycle(Protocol):
    def request_stop(self, db: Session, session_id: str) -> None:
        """Persist idempotent cancellation; session is already revoked."""

    def is_drained(self, db: Session, session_id: str) -> bool:
        """True only after every admitted operation has lost publication ability."""

    def delete_private_data(self, db: Session, session_id: str) -> None:
        """Remove future task/extraction/snapshot rows before core profile cleanup."""


class NoWorkLifecycle:
    """F05 only: legal exclusively while paid work and task admission are disabled."""

    def request_stop(self, db, session_id):
        pass

    def is_drained(self, db, session_id):
        return db.scalar(
            select(WebExtractionORM.id).where(
                WebExtractionORM.session_id == session_id,
                WebExtractionORM.status == "pending",
            )
        ) is None and (
            db.scalar(
                select(WebSearchTaskORM.id)
                .where(
                    WebSearchTaskORM.session_id == session_id,
                    WebSearchTaskORM.status.in_(("queued", "running", "cancelling")),
                )
                .limit(1)
            )
            is None
        )

    def delete_private_data(self, db, session_id):
        db.execute(
            delete(WebMutationORM).where(WebMutationORM.session_id == session_id)
        )


def validate_lifecycle(config, lifecycle):
    if config.WEB_PAID_WORK_ENABLED and not getattr(
        lifecycle, "supports_paid_work", False
    ):
        raise ValueError("Paid work requires an explicitly wired work lifecycle")
    if config.WEB_LOCAL_QUEUE_ENABLED and isinstance(lifecycle, NoWorkLifecycle):
        raise ValueError("Task admission requires the queued-task lifecycle")


def token_hash(token: str) -> str:
    if not isinstance(token, str) or not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", token):
        raise SessionAccessError("session_required")
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def create_session(db, config):
    now = datetime.now(UTC)
    token = secrets.token_urlsafe(32)
    row = WebSessionORM(
        id=uuid4().hex,
        token_hash=token_hash(token),
        created_at=now,
        expires_at=now + timedelta(hours=config.WEB_SESSION_RETENTION_HOURS),
        work_drained=False,
    )
    db.add(row)
    db.flush()
    return row, token


def authenticate(db, token, *, deletion=False):
    row = db.scalar(
        select(WebSessionORM)
        .where(WebSessionORM.token_hash == token_hash(token))
        .with_for_update()
    )
    if row is None:
        raise SessionAccessError("session_required")
    if not deletion:
        if row.revoked_at is not None:
            raise SessionAccessError("session_revoked")
        if row.expires_at <= datetime.now(UTC):
            raise SessionAccessError("session_expired")
    return row


def require_owned_profile(db, session, profile_id):
    # Call only with a session returned by authenticate() in this transaction.
    require_active_row(db, session.id)
    profile = db.scalar(
        select(CandidateProfileORM)
        .join(WebProfileOwnershipORM)
        .where(
            WebProfileOwnershipORM.session_id == session.id,
            CandidateProfileORM.id == profile_id,
        )
    )
    if profile is None:
        raise SessionAccessError("not_found")
    return profile


def require_owned_run(db, session, run_id):
    require_active_row(db, session.id)
    run = db.scalar(
        select(SearchRunORM)
        .join(
            WebProfileOwnershipORM,
            WebProfileOwnershipORM.profile_id == SearchRunORM.profile_id,
        )
        .where(
            WebProfileOwnershipORM.session_id == session.id,
            SearchRunORM.run_id == run_id,
        )
    )
    if run is None:
        raise SessionAccessError("not_found")
    return run


def require_active_row(db, session_id):
    row = db.scalar(
        select(WebSessionORM)
        .where(WebSessionORM.id == session_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if row is None or row.revoked_at is not None:
        raise SessionAccessError("session_revoked")
    if row.expires_at <= datetime.now(UTC):
        raise SessionAccessError("session_expired")
    return row


def session_view(db, row):
    active = db.scalar(
        select(WebProfileOwnershipORM.profile_id)
        .where(WebProfileOwnershipORM.session_id == row.id)
        .order_by(
            WebProfileOwnershipORM.created_at.desc(), WebProfileOwnershipORM.profile_id
        )
        .limit(1)
    )
    task = db.scalar(
        select(WebSearchTaskORM).where(
            WebSearchTaskORM.session_id == row.id,
            WebSearchTaskORM.status.in_(("queued", "running", "cancelling")),
        )
    )
    selected_run = (
        task.run_id
        if task
        else db.scalar(
            select(WebSearchTaskORM.run_id)
            .where(WebSearchTaskORM.session_id == row.id)
            .order_by(WebSearchTaskORM.created_at.desc(), WebSearchTaskORM.id.desc())
            .limit(1)
        )
    )
    return SessionView(
        session_id=row.id,
        created_at=row.created_at.isoformat(),
        expires_at=row.expires_at.isoformat(),
        active_profile_id=active,
        active_task_id=task.id if task else None,
        selected_run_id=selected_run,
    )


def deletion_view(row):
    return DeletionStatus(
        status="deleted" if row.deleted_at else "pending",
        requested_at=row.deletion_requested_at.isoformat(),
        expires_at=row.deletion_expires_at.isoformat(),
        deleted_at=row.deleted_at.isoformat() if row.deleted_at else None,
        work_drained=row.work_drained,
        poll_after_ms=None if row.deleted_at else 500,
    )


def finish_deletion(db, session_id, lifecycle):
    row = db.scalar(
        select(WebSessionORM).where(WebSessionORM.id == session_id).with_for_update()
    )
    if row.deletion_requested_at is None or row.revoked_at is None:
        raise ValueError("Deletion requires committed revocation")
    if row.deleted_at is None:
        lifecycle.request_stop(db, row.id)
        if lifecycle.is_drained(db, row.id):
            lifecycle.delete_private_data(db, row.id)
            profiles = select(WebProfileOwnershipORM.profile_id).where(
                WebProfileOwnershipORM.session_id == row.id
            )
            runs = select(SearchRunORM.run_id).where(
                SearchRunORM.profile_id.in_(profiles)
            )
            db.execute(delete(TraceORM).where(TraceORM.run_id.in_(runs)))
            for model in (SearchRunORM, CandidateEvidenceORM, PreferenceORM):
                db.execute(delete(model).where(model.profile_id.in_(profiles)))
            # Materialize identifiers before removing ownership rows.
            ids = list(db.scalars(profiles))
            db.execute(
                delete(WebProfileOwnershipORM).where(
                    WebProfileOwnershipORM.session_id == row.id
                )
            )
            db.execute(
                delete(CandidateProfileORM).where(CandidateProfileORM.id.in_(ids))
            )
            row.work_drained, row.deleted_at = True, datetime.now(UTC)
        db.commit()
    return row


def request_deletion(db, token, config, lifecycle):
    row = authenticate(db, token, deletion=True)
    # Domain-separated derivation permits duplicate DELETE after a lost response,
    # without storing or rotating raw receipts. A receipt cannot recover its token.
    receipt = hashlib.sha256(
        b"careermatch-deletion-v1\0" + token.encode("ascii")
    ).hexdigest()
    if row.deletion_requested_at is None:
        now = datetime.now(UTC)
        row.revoked_at = row.revoked_at or now
        row.deletion_requested_at = now
        row.deletion_expires_at = now + timedelta(
            hours=config.WEB_DELETION_RECEIPT_HOURS
        )
        row.deletion_token_hash = token_hash(receipt)
    elif row.deletion_expires_at <= datetime.now(UTC):
        raise SessionAccessError("session_expired")
    row.deletion_token_hash = token_hash(receipt)
    session_id = row.id
    db.commit()  # Access stays revoked even if the drain/cleanup adapter fails.
    return finish_deletion(db, session_id, lifecycle), receipt


def read_deletion(db, receipt):
    try:
        digest = token_hash(receipt)
    except SessionAccessError:
        raise SessionAccessError("not_found") from None
    row = db.scalar(
        select(WebSessionORM)
        .where(WebSessionORM.deletion_token_hash == digest)
        .execution_options(populate_existing=True)
    )
    if row is None or row.deletion_expires_at <= datetime.now(UTC):
        raise SessionAccessError("not_found")
    return deletion_view(row)


def locked_deletion_status(db, receipt, lifecycle):
    """Refresh cleanup on receipt polling without restoring session authority."""
    status = read_deletion(db, receipt)
    if status.status != "pending":
        return status
    session_id = db.scalar(
        select(WebSessionORM.id).where(
            WebSessionORM.deletion_token_hash == token_hash(receipt),
        )
    )
    if session_id is None:
        raise SessionAccessError("not_found")
    return deletion_view(finish_deletion(db, session_id, lifecycle))


def cleanup_expired_sessions(db, config, lifecycle, *, limit=100):
    """Bounded maintenance hook; scheduling/draining is wired in F08/F22.

    Expiry already rejects access without this sweep. Retain nonprivate tombstones
    through receipt expiry; never mistake them for unremoved résumé data.
    """
    now = datetime.now(UTC)
    rows = list(
        db.scalars(
            select(WebSessionORM)
            .where(WebSessionORM.expires_at <= now, WebSessionORM.deleted_at.is_(None))
            .order_by(WebSessionORM.expires_at)
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
    )
    ids = [row.id for row in rows]
    for row in rows:
        row.revoked_at = row.revoked_at or now
        row.deletion_requested_at = row.deletion_requested_at or now
        row.deletion_expires_at = row.deletion_expires_at or now + timedelta(
            hours=config.WEB_DELETION_RECEIPT_HOURS
        )
    db.commit()
    for session_id in ids:
        finish_deletion(db, session_id, lifecycle)
    db.execute(
        delete(WebSessionORM).where(
            WebSessionORM.deleted_at.is_not(None),
            WebSessionORM.deletion_expires_at <= now,
        )
    )
    db.commit()
    return len(ids)
