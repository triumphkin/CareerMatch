"""FastAPI application with bounded request bodies and privacy-safe errors."""

import logging
import math
import re
from contextlib import asynccontextmanager
from uuid import uuid4

from anyio import to_thread
from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.exceptions import HTTPException

from app.api.routes import MAX_UPLOAD_BYTES, router
from app.config import settings
from app.db.session import engine
from app.services.llm_client import GeminiRequestError, GeminiResponseError
from app.services.profile_service import ResumeExtractionError
from app.services.web_execution import BoundedWorkLifecycle, fresh_configured
from app.services.web_sessions import SessionAccessError, validate_lifecycle
from app.web.contracts import ERROR_HTTP_STATUS, ERROR_MESSAGES, WEB_MAX_REQUEST_BYTES
from app.web.router import router as web_router
from scripts.check_db_baseline import SchemaMismatch, assert_migration_ready

logger = logging.getLogger(__name__)


class RequestContextMiddleware:
    """Pure ASGI middleware; no sync database operations on the event loop."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope.get("headers", []))
        is_web = scope.get("path", "").startswith("/web/")
        body_limit = WEB_MAX_REQUEST_BYTES if is_web else MAX_UPLOAD_BYTES + 65536
        supplied = headers.get(b"x-request-id", b"").decode("ascii", errors="ignore")
        request_id = (
            supplied if re.fullmatch(r"[A-Za-z0-9_-]{1,64}", supplied) else uuid4().hex
        )
        scope.setdefault("state", {})["request_id"] = request_id

        async def identified(message):
            if message["type"] == "http.response.start":
                message = dict(message)
                message["headers"] = [
                    (key, value)
                    for key, value in message.get("headers", [])
                    if key.lower() != b"x-request-id"
                ] + [(b"x-request-id", request_id.encode("ascii"))]
                if is_web:
                    message["headers"] = [
                        (k, v)
                        for k, v in message["headers"]
                        if k.lower() not in {b"cache-control", b"pragma"}
                    ] + [(b"cache-control", b"no-store"), (b"pragma", b"no-cache")]
            await send(message)

        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            size += len(chunk)
            if size > body_limit:
                content = {
                    "detail": "Request body is too large",
                    "request_id": request_id,
                }
                if is_web:
                    content = {
                        "error": {
                            "code": "upload_too_large",
                            "message": ERROR_MESSAGES["upload_too_large"],
                            "field_errors": {},
                        },
                        "request_id": request_id,
                    }
                response = JSONResponse(
                    status_code=413,
                    content=content,
                )
                await response(scope, receive, identified)
                return
            chunks.append(chunk)
            if not message.get("more_body", False):
                break
        delivered = False

        async def replay():
            nonlocal delivered
            if not delivered:
                delivered = True
                return {
                    "type": "http.request",
                    "body": b"".join(chunks),
                    "more_body": False,
                }
            return await receive()

        await self.app(scope, replay, identified)


def migration_readiness():
    try:
        with engine.connect() as connection:
            assert_migration_ready(connection)
    except SchemaMismatch as error:
        raise RuntimeError(f"Database migration readiness failed: {error}") from None
    except SQLAlchemyError:
        raise RuntimeError(
            "Database migration readiness failed; run the documented deployment checks"
        ) from None


def create_app(
    *, search_timeout_seconds=120.0, web_settings=None, session_lifecycle=None
):
    if (
        isinstance(search_timeout_seconds, bool)
        or not isinstance(search_timeout_seconds, (int, float))
        or not math.isfinite(search_timeout_seconds)
        or not 0 < search_timeout_seconds <= 120
    ):
        raise ValueError("Search timeout must be finite and between 0 and 120 seconds")
    config = web_settings if web_settings is not None else settings
    if config.WEB_PAID_WORK_ENABLED and not fresh_configured(config):
        raise ValueError(
            "Paid work lifecycle requires a supported provider and deadline configuration"
        )
    lifecycle = (
        session_lifecycle if session_lifecycle is not None else BoundedWorkLifecycle()
    )
    validate_lifecycle(config, lifecycle)
    production = config.WEB_MODE == "production"
    if production and len(config.WEB_SERVICE_TOKEN) < 32:
        raise ValueError(
            "Production requires a private service token of at least 32 characters"
        )

    @asynccontextmanager
    async def lifespan(app):
        if production:
            await to_thread.run_sync(migration_readiness)
        yield

    app = FastAPI(
        title="CareerMatch",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if production else "/docs",
        redoc_url=None if production else "/redoc",
        openapi_url=None if production else "/openapi.json",
    )
    app.state.web_settings = config
    app.state.session_lifecycle = lifecycle
    app.state.search_timeout_seconds = search_timeout_seconds
    app.add_middleware(RequestContextMiddleware)

    def check_ready(request: Request):
        if production and request.url.path == "/ready":
            try:
                migration_readiness()
            except RuntimeError:
                raise HTTPException(503, "Database migrations are not ready") from None

    legacy = APIRouter()
    legacy.routes = [
        r for r in router.routes if not production or r.path in {"/health", "/ready"}
    ]
    app.include_router(legacy, dependencies=[Depends(check_ready)])
    app.include_router(web_router)

    def response(request, status, detail):
        request_id = getattr(request.state, "request_id", uuid4().hex)
        if request.url.path.startswith("/web/"):
            code = {
                403: "service_forbidden",
                404: "not_found",
                409: "version_conflict",
                413: "upload_too_large",
                422: "invalid_request",
                503: "execution_disabled",
            }.get(status, "internal_error")
            return JSONResponse(
                status_code=status,
                content={
                    "error": {
                        "code": code,
                        "message": ERROR_MESSAGES[code],
                        "field_errors": {},
                    },
                    "request_id": request_id,
                },
                headers={"X-Request-ID": request_id, "Cache-Control": "no-store"},
            )
        return JSONResponse(
            status_code=status,
            content={"detail": detail, "request_id": request_id},
            headers={"X-Request-ID": request_id},
        )

    @app.exception_handler(SessionAccessError)
    async def session_error(request: Request, error: SessionAccessError):
        return JSONResponse(
            status_code=ERROR_HTTP_STATUS[error.code],
            content={
                "error": {
                    "code": error.code,
                    "message": ERROR_MESSAGES[error.code],
                    "field_errors": {},
                },
                "request_id": getattr(request.state, "request_id", uuid4().hex),
            },
            headers={"Cache-Control": "no-store"},
        )

    @app.exception_handler(RequestValidationError)
    async def invalid_request(request: Request, error: RequestValidationError):
        # Pydantic's input/ctx may contain the complete résumé or credentials.
        return response(request, 422, "Invalid request")

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, error: HTTPException):
        return response(request, error.status_code, error.detail)

    @app.exception_handler(ResumeExtractionError)
    async def extraction_error(request: Request, error: ResumeExtractionError):
        return response(
            request,
            422,
            "Resume could not be extracted; provide readable text or an unlocked PDF",
        )

    @app.exception_handler(GeminiRequestError)
    @app.exception_handler(GeminiResponseError)
    async def provider_error(request: Request, error: Exception):
        return response(
            request, 502, "Model service failed; no fabricated fallback was used"
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error(request: Request, error: IntegrityError):
        return response(request, 409, "The update conflicts with existing data")

    @app.exception_handler(SQLAlchemyError)
    async def database_error(request: Request, error: SQLAlchemyError):
        return response(request, 503, "Database is unavailable")

    @app.exception_handler(OverflowError)
    async def version_overflow(request: Request, error: OverflowError):
        return response(request, 409, "Version limit reached")

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, error: Exception):
        logger.error(
            "Request failed request_id=%s error_type=%s",
            request.state.request_id,
            type(error).__name__,
        )
        return response(request, 500, "Internal server error")

    return app


app = create_app()
