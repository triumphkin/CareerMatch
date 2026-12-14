"""F05 session endpoints; no extraction, search admission or model calls."""

from fastapi import APIRouter, Request, Response

from app.services import web_sessions as sessions
from app.web.contracts import (
    DeletionReceipt,
    DeletionStatus,
    SessionCreated,
    SessionView,
)
from app.web.dependencies import ActiveSession, WebDb, session_token

router = APIRouter()


@router.post("/sessions", response_model=SessionCreated, status_code=201)
def create_session(request: Request, db: WebDb):
    row, token = sessions.create_session(db, request.app.state.web_settings)
    result = SessionCreated(session=sessions.session_view(db, row), session_token=token)
    db.commit()
    return result


@router.get("/session", response_model=SessionView)
def get_session(db: WebDb, session: ActiveSession):
    return sessions.session_view(db, session)


@router.delete(
    "/session",
    response_model=DeletionReceipt,
    responses={202: {"model": DeletionReceipt}},
)
def delete_session(request: Request, response: Response, db: WebDb):
    row, receipt = sessions.request_deletion(
        db,
        session_token(request),
        request.app.state.web_settings,
        request.app.state.session_lifecycle,
    )
    response.status_code = 200 if row.deleted_at else 202
    return DeletionReceipt(deletion=sessions.deletion_view(row), receipt_token=receipt)


@router.get("/session/deletion", response_model=DeletionStatus)
def get_deletion(request: Request, db: WebDb):
    tokens = request.headers.getlist("x-cm-deletion-receipt")
    if len(tokens) != 1:
        raise sessions.SessionAccessError("not_found")
    return sessions.locked_deletion_status(
        db, tokens[0], request.app.state.session_lifecycle
    )
