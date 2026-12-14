"""Session-owned, retry-safe feedback on returned jobs."""

from fastapi import APIRouter

from app.api.routes import record_returned_job_feedback
from app.services.web_idempotency import complete_mutation, reserve_mutation
from app.services.web_sessions import SessionAccessError, require_owned_run
from app.web.contracts import FeedbackInput, FeedbackResponse
from app.web.dependencies import ActiveSession, WebDb
from app.web.mutation_guard import MutationKey

router = APIRouter()


@router.post("/feedback", status_code=201, response_model=FeedbackResponse)
def feedback(body: FeedbackInput, db: WebDb, session: ActiveSession, key: MutationKey):
    run = require_owned_run(db, session, body.run_id)
    if run.status == "running":
        raise SessionAccessError("not_ready")
    record, created = reserve_mutation(
        db, session, "feedback", key, body.model_dump(mode="json")
    )
    if not created:
        return FeedbackResponse.model_validate(record.response)
    result = FeedbackResponse.model_validate(
        record_returned_job_feedback(db, run, body)
    )
    complete_mutation(record, result.feedback_id, result)
    db.commit()
    return result
