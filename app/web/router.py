"""Web adapter composition; every endpoint requires the private gateway key."""

from fastapi import APIRouter, Depends

from app.web.capability_routes import router as capabilities
from app.web.dependencies import require_service
from app.web.evidence_routes import router as evidence
from app.web.feedback_routes import router as feedback
from app.web.profile_routes import router as profiles
from app.web.search_routes import router as searches
from app.web.session_routes import router as sessions
from app.web.task_routes import router as tasks

router = APIRouter(prefix="/web/v1", dependencies=[Depends(require_service)])
router.include_router(sessions)
router.include_router(capabilities)
router.include_router(profiles)
router.include_router(searches)
router.include_router(evidence)
router.include_router(tasks)
router.include_router(feedback)
