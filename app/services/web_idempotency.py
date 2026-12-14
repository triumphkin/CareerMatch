"""Transaction-scoped mutation records. Successful mutations and receipts commit together."""

import hashlib
import json
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.db.web_models import WebMutationORM
from app.services.web_sessions import SessionAccessError, require_active_row


def request_digest(data: dict) -> str:
    """Hash validated semantic inputs, including the target resource if applicable."""
    canonical = json.dumps(data, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def reserve_mutation(db, session, operation: str, key: str, data: dict):
    require_active_row(db, session.id)
    digest = request_digest(data)
    created = db.scalar(
        insert(WebMutationORM)
        .values(
            id=uuid4().hex,
            session_id=session.id,
            operation=operation,
            key=key,
            digest=digest,
            status="pending",
        )
        .on_conflict_do_nothing(index_elements=["session_id", "operation", "key"])
        .returning(WebMutationORM)
    )
    if created is not None:
        return created, True
    existing = db.scalar(
        select(WebMutationORM).where(
            WebMutationORM.session_id == session.id,
            WebMutationORM.operation == operation,
            WebMutationORM.key == key,
        )
    )
    if existing.digest != digest:
        raise SessionAccessError("idempotency_conflict")
    return existing, False


def complete_mutation(record, resource_id: str, response=None):
    record.status = "succeeded"
    record.resource_id = resource_id
    if response is not None:
        record.response = response.model_dump(mode="json")
