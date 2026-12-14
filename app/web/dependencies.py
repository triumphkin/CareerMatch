"""Private gateway credentials and synchronous per-request ownership checks."""

import secrets
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.services.web_sessions import SessionAccessError, authenticate


def get_web_db():
    with SessionLocal() as db:
        yield db


WebDb = Annotated[Session, Depends(get_web_db)]


def require_service(request: Request):
    expected = request.app.state.web_settings.WEB_SERVICE_TOKEN
    supplied = request.headers.getlist("x-cm-service-token")
    if (
        len(expected) < 32
        or len(supplied) != 1
        or not secrets.compare_digest(supplied[0].encode(), expected.encode())
    ):
        raise SessionAccessError("service_forbidden")


def session_token(request: Request):
    tokens = request.headers.getlist("x-cm-session-token")
    if len(tokens) != 1:
        raise SessionAccessError("session_required")
    return tokens[0]


def active_session(request: Request, db: WebDb):
    return authenticate(db, session_token(request))


ActiveSession = Annotated[object, Depends(active_session)]
