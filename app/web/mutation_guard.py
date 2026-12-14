"""HTTP boundary for required idempotency keys and safe structured errors."""

import re
from typing import Annotated

from fastapi import Depends, Header, Request
from fastapi.responses import JSONResponse

from app.services.web_sessions import SessionAccessError
from app.web.contracts import (
    ERROR_HTTP_STATUS,
    ERROR_MESSAGES,
    ErrorResponse,
    SafeError,
)


def idempotency_key(
    values: Annotated[list[str] | None, Header(alias="Idempotency-Key")] = None,
) -> str:
    if (
        values is None
        or len(values) != 1
        or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", values[0])
    ):
        raise SessionAccessError("invalid_request")
    return values[0]


MutationKey = Annotated[str, Depends(idempotency_key)]


def safe_error(request: Request, code, **fields) -> JSONResponse:
    body = ErrorResponse(
        error=SafeError(code=code, message=ERROR_MESSAGES[code]),
        request_id=request.state.request_id,
        **fields,
    )
    retry = body.retry_after_seconds
    return JSONResponse(
        status_code=ERROR_HTTP_STATUS[code],
        content=body.model_dump(exclude_none=True),
        headers={"Retry-After": str(retry)} if retry else None,
    )
