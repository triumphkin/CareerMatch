"""Restore existing search results and safe, timestamped web trace events."""

from fastapi import APIRouter

from app.api.routes import _run_view
from app.services.web_evidence import owned_run_snapshot
from app.services.web_sessions import SessionAccessError
from app.web.contracts import Identifier, SearchResult, TraceResponse
from app.web.dependencies import ActiveSession, WebDb

router = APIRouter()


@router.get("/searches/{run_id}", response_model=SearchResult)
def result(run_id: Identifier, db: WebDb, session: ActiveSession):
    run, snapshot = owned_run_snapshot(db, session, run_id)
    if run.status == "running":
        raise SessionAccessError("not_ready")
    payload = _run_view(db, run)
    if snapshot.usage_complete is not None:
        payload["usage_complete"] = snapshot.usage_complete
    payload["created_at"] = run.created_at.isoformat()
    if not payload["usage_complete"]:
        payload.update(total_tokens=None, estimated_cost_usd=None)
    return SearchResult.model_validate(
        {
            **payload,
            "task_id": snapshot.task_id,
            "provenance": snapshot.provenance,
        }
    )


@router.get("/searches/{run_id}/trace", response_model=TraceResponse)
def trace(run_id: Identifier, db: WebDb, session: ActiveSession):
    _, snapshot = owned_run_snapshot(db, session, run_id)
    # Legacy trace rows don't carry timestamps or task IDs, so they cannot be
    # promoted to progress events. Legacy callers keep their redacted trace API.
    return TraceResponse.model_validate(snapshot.trace)
