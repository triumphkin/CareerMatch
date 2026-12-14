"""Owned profile restoration and provider-free fictional sample creation."""

from app.agents.tools import get_candidate_evidence, get_preferences
from app.db.web_models import WebProfileExtractionORM, WebProfileOwnershipORM
from app.services.profile_service import (
    add_user_statement_evidence,
    persist_extracted_profile,
)
from app.services.web_sessions import SessionAccessError
from app.web.contracts import ExtractionPreview, ProfileView, UploadLimits

SAMPLE_NAME = "Asha Example"
SAMPLE_PROJECT = "Built a Python search project for a fictional college club."
SAMPLE_TEXT = "Asha Example (fictional student)\n\nProjects\n" + SAMPLE_PROJECT
SAMPLE_STATEMENT = "I studied Multi-agent AI."


def clone_sample(db, session):
    profile = persist_extracted_profile(
        db,
        SAMPLE_NAME,
        SAMPLE_TEXT,
        [
            {
                "skill": "Python",
                "source_type": "artifact_excerpt",
                "source_excerpt": SAMPLE_PROJECT,
                "source_id": "resume_text",
                "verification_status": "project_backed",
            }
        ],
    )
    add_user_statement_evidence(db, profile.id, "Multi-agent AI", SAMPLE_STATEMENT)
    db.add_all(
        [
            WebProfileOwnershipORM(profile_id=profile.id, session_id=session.id),
            WebProfileExtractionORM(profile_id=profile.id, origin="fictional_sample"),
        ]
    )
    db.flush()
    return profile


def profile_view(db, profile):
    extraction = db.get(WebProfileExtractionORM, profile.id)
    if extraction is None:
        raise SessionAccessError("not_ready")
    return ProfileView(
        profile_id=profile.id,
        name=profile.name,
        profile_version=profile.profile_version,
        is_confirmed=profile.is_confirmed,
        evidence=get_candidate_evidence(db, profile.id, profile.profile_version),
        preferences=get_preferences(db, profile.id) if profile.is_confirmed else None,
        origin="sample" if extraction.origin == "fictional_sample" else "personal",
        extraction_operation_id=extraction.operation_id,
    )


def extraction_preview(db, profile):
    extraction = db.get(WebProfileExtractionORM, profile.id)
    origin = extraction.origin if extraction is not None else "unavailable"
    text = profile.raw_resume_text
    available = origin != "unavailable" and bool(text.strip())
    limit = UploadLimits.model_fields["max_text_chars"].default
    return ExtractionPreview(
        profile_id=profile.id,
        profile_version=profile.profile_version,
        available=available,
        text=text[:limit] if available else None,
        truncated=available and len(text) > limit,
        origin=origin if available else "unavailable",
    )
