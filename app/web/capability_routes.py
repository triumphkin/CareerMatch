"""Capability discovery requires the gateway credential but no session."""

from fastapi import APIRouter, Request

from app.services.web_capabilities import capabilities
from app.web.contracts import Capabilities
from app.web.dependencies import WebDb

router = APIRouter()


@router.get("/capabilities", response_model=Capabilities)
def read_capabilities(request: Request, db: WebDb):
    return capabilities(request.app.state.web_settings, db)
