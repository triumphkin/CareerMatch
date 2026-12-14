"""Only the owner of a run may inspect its captured evidence."""

from fastapi import APIRouter

from app.services.web_evidence import owned_run_snapshot, read_evidence
from app.web.contracts import EvidenceSnapshot, Identifier
from app.web.dependencies import ActiveSession, WebDb

router = APIRouter()


@router.get("/searches/{run_id}/evidence", response_model=EvidenceSnapshot)
def evidence(run_id: Identifier, db: WebDb, session: ActiveSession):
    run, snapshot = owned_run_snapshot(db, session, run_id)
    return read_evidence(run, snapshot)
