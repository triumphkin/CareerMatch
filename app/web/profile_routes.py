"""Session-owned profile adapters. Personal extraction is gated until F07/F08."""

import hashlib
import json
from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError
from starlette.datastructures import UploadFile
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api import routes as legacy
from app.db.web_models import WebExtractionORM
from app.services import web_profiles
from app.services.web_execution import (
    ExtractionBusy,
    admit_extraction,
    fresh_configured,
    operation_view,
    run_extraction,
)
from app.services.web_idempotency import complete_mutation, reserve_mutation
from app.services.web_limits import QuotaExceeded, trusted_client_ip, worker_available
from app.services.web_sessions import SessionAccessError, require_owned_profile
from app.web import contracts
from app.web.dependencies import ActiveSession, WebDb
from app.web.mutation_guard import MutationKey, safe_error

router = APIRouter()


@dataclass(frozen=True, repr=False)
class ProfileUpload:
    name: str
    raw_text: str | None = None
    pdf_bytes: bytes | None = None


async def parse_profile_upload(request: Request) -> ProfileUpload:
    media_type = (
        request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    )
    try:
        if media_type == "application/json":
            parsed = contracts.ProfileTextInput.model_validate(await request.json())
            return ProfileUpload(parsed.name, raw_text=parsed.raw_text)
        if media_type != "multipart/form-data":
            raise SessionAccessError("unsupported_media_type")
        async with request.form(
            max_files=1, max_fields=2, max_part_size=contracts.WEB_MAX_REQUEST_BYTES
        ) as form:
            keys = set(form)
            if any(len(form.getlist(key)) != 1 for key in keys):
                raise SessionAccessError("invalid_request")
            if keys == {"name", "raw_text"}:
                parsed = contracts.ProfileTextInput.model_validate(dict(form))
                return ProfileUpload(parsed.name, raw_text=parsed.raw_text)
            if keys != {"name", "file"} or not isinstance(form["file"], UploadFile):
                raise SessionAccessError("invalid_request")
            upload = form["file"]
            if upload.content_type != "application/pdf":
                raise SessionAccessError("unsupported_media_type")
            parsed = contracts.ProfilePDFInput.model_validate(
                {"name": form["name"], "file": "upload"}
            )
            data = await upload.read(contracts.WEB_MAX_PDF_BYTES + 1)
            if len(data) > contracts.WEB_MAX_PDF_BYTES:
                raise SessionAccessError("upload_too_large")
            if not data.startswith(b"%PDF-"):
                raise SessionAccessError("invalid_request")
            return ProfileUpload(parsed.name, pdf_bytes=data)
    except (
        ValidationError,
        json.JSONDecodeError,
        UnicodeDecodeError,
        StarletteHTTPException,
    ):
        raise SessionAccessError("invalid_request") from None


@router.post("/profiles", status_code=201, response_model=contracts.ProfileView)
def create_personal_profile(
    request: Request,
    session: ActiveSession,
    db: WebDb,
    key: MutationKey,
    upload: Annotated[ProfileUpload, Depends(parse_profile_upload)],
):
    record, created = reserve_mutation(
        db,
        session,
        "profile_upload",
        key,
        {
            "name": upload.name,
            "raw_text": upload.raw_text,
            "pdf_sha256": hashlib.sha256(upload.pdf_bytes).hexdigest()
            if upload.pdf_bytes
            else None,
        },
    )
    config = request.app.state.web_settings
    if not created:
        if record.response is not None:
            return contracts.ProfileView.model_validate(record.response)
        operation = db.get(WebExtractionORM, record.id)
        if operation is not None and operation.status == "pending":
            return safe_error(
                request,
                "operation_pending",
                operation_id=operation.id,
                retry_after_seconds=1,
            )
        if operation is not None:
            return safe_error(request, operation.error_code, operation_id=operation.id)
        raise SessionAccessError("execution_disabled")
    if not fresh_configured(config) or not worker_available(db):
        record.status = "disabled"
        db.commit()
        raise SessionAccessError("execution_disabled")
    try:
        operation = admit_extraction(
            db, session, record, config, trusted_client_ip(request, config)
        )
    except ExtractionBusy:
        return safe_error(request, "queue_full", retry_after_seconds=1)
    except QuotaExceeded:
        return safe_error(request, "quota_exceeded", retry_after_seconds=60)
    engine = db.get_bind()
    session_id, operation_id, deadline = session.id, operation.id, operation.deadline_at
    db.commit()
    result, error = run_extraction(
        engine, config, session_id, operation_id, deadline, upload
    )
    return (
        result
        if result is not None
        else safe_error(request, error, operation_id=operation_id)
    )


@router.get(
    "/profile-operations/{operation_id}", response_model=contracts.ExtractionOperation
)
def extraction_status(
    operation_id: contracts.Identifier, db: WebDb, session: ActiveSession
):
    operation = db.get(WebExtractionORM, operation_id)
    if operation is None or operation.session_id != session.id:
        raise SessionAccessError("not_found")
    return operation_view(operation)


@router.post("/profiles/sample", status_code=201, response_model=contracts.ProfileView)
def create_sample(
    body: contracts.SampleProfileInput,
    db: WebDb,
    session: ActiveSession,
    key: MutationKey,
):
    record, created = reserve_mutation(
        db, session, "profile_sample", key, body.model_dump(mode="json")
    )
    if not created:
        return contracts.ProfileView.model_validate(record.response)
    result = web_profiles.profile_view(db, web_profiles.clone_sample(db, session))
    complete_mutation(record, result.profile_id, result)
    db.commit()
    return result


@router.get("/profiles/{profile_id}", response_model=contracts.ProfileView)
def read_profile(profile_id: contracts.Identifier, db: WebDb, session: ActiveSession):
    return web_profiles.profile_view(db, require_owned_profile(db, session, profile_id))


@router.get(
    "/profiles/{profile_id}/extraction", response_model=contracts.ExtractionPreview
)
def read_extraction(
    profile_id: contracts.Identifier, db: WebDb, session: ActiveSession
):
    return web_profiles.extraction_preview(
        db, require_owned_profile(db, session, profile_id)
    )


@router.post("/profiles/{profile_id}/confirm", response_model=contracts.ProfileView)
def confirm_profile(
    profile_id: contracts.Identifier,
    body: contracts.ConfirmInput,
    db: WebDb,
    session: ActiveSession,
    key: MutationKey,
):
    require_owned_profile(db, session, profile_id)
    record, created = reserve_mutation(
        db,
        session,
        "profile_confirm",
        key,
        {
            "profile_id": profile_id,
            "body": body.model_dump(mode="json"),
        },
    )
    if not created:
        return contracts.ProfileView.model_validate(record.response)
    try:
        profile, _ = legacy.confirm_profile_draft(
            db, profile_id, legacy.ConfirmInput.model_validate(body.model_dump())
        )
    except legacy.ProfileAlreadyConfirmed:
        raise SessionAccessError("already_confirmed") from None
    result = web_profiles.profile_view(db, profile)
    complete_mutation(record, profile_id, result)
    db.commit()
    return result


def validate_web_preferences(hard, soft):
    contracts.HardConstraints.model_validate(hard.model_dump(mode="json"))
    contracts.SoftPreferences.model_validate(soft.model_dump(mode="json"))


@router.patch(
    "/profiles/{profile_id}/preferences", response_model=contracts.PreferenceState
)
def patch_preferences(
    request: Request,
    profile_id: contracts.Identifier,
    body: contracts.PreferencePatch,
    db: WebDb,
    session: ActiveSession,
    key: MutationKey,
):
    profile = require_owned_profile(db, session, profile_id)
    if not profile.is_confirmed:
        raise SessionAccessError("not_ready")
    record, created = reserve_mutation(
        db,
        session,
        "preferences_patch",
        key,
        {
            "profile_id": profile_id,
            "body": body.model_dump(mode="json", exclude_unset=True),
        },
    )
    if not created:
        return contracts.PreferenceState.model_validate(record.response)
    try:
        preference = legacy.apply_preference_patch(
            db,
            profile_id,
            legacy.PreferencePatch.model_validate(body.model_dump(exclude_unset=True)),
            validate_merged=validate_web_preferences,
        )
    except legacy.PreferenceVersionConflict as error:
        return safe_error(
            request,
            "version_conflict",
            current_preference_version=error.current_version,
        )
    result = contracts.PreferenceState.model_validate(
        preference.model_dump(mode="json")
    )
    complete_mutation(record, profile_id, result)
    db.commit()
    return result
