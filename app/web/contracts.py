"""F01 v1 transport specification. Importing this module performs no I/O.

These DTOs are not Gemini response schemas or replacements for core contracts.
The route catalog is planned, not evidence of registered FastAPI endpoints.
"""

from datetime import datetime
from typing import Annotated, Literal, get_args, get_origin

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

CONTRACT_VERSION = 1
WEB_MAX_PDF_BYTES = 3 * 1024 * 1024
WEB_MAX_REQUEST_BYTES = 7 * 1024 * 1024 // 2
SUPPORTED_CITIES = (
    "Bengaluru",
    "Delhi",
    "Hyderabad",
    "Pune",
    "Mumbai",
    "Chennai",
    "San Francisco",
    "New York",
    "Toronto",
    "Vancouver",
)

Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,128}$")]
JobId = Annotated[
    str, Field(pattern=r"^job_(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})$", max_length=128)
]
EvidenceId = Annotated[
    str, Field(pattern=r"^ev_[A-Za-z0-9]+(?:_[0-9]{3,})?$", max_length=128)
]
ExcerptId = Annotated[
    str,
    Field(
        pattern=r"^job_(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})_ex_(?:0[1-9]|[1-9][0-9]+)$",
        max_length=160,
    ),
]
SourceId = Annotated[
    str,
    Field(
        pattern=r"^(?:resume_text|resume_page_(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})|user_statement_[a-f0-9]{32})$"
    ),
]
Hash = Annotated[str, Field(pattern=r"^[a-f0-9]{64}$")]
SecretToken = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{43,128}$", repr=False)]
Version = Annotated[int, Field(ge=1, le=2**31 - 1)]
Count = Annotated[int, Field(ge=0, le=2**31 - 1)]
Nonnegative = Annotated[float, Field(ge=0, allow_inf_nan=False)]


def _nonblank(value: str) -> str:
    if not value.strip() or "\x00" in value:
        raise ValueError("Expected nonblank text without NUL")
    return value


def _timestamp(value: str) -> str:
    parsed = datetime.fromisoformat(value)
    if parsed.utcoffset() is None:
        raise ValueError("An explicit timezone is required")
    return value


Text = Annotated[
    str, Field(min_length=1, max_length=100_000), AfterValidator(_nonblank)
]
ShortText = Annotated[
    str, Field(min_length=1, max_length=200), AfterValidator(_nonblank)
]
Timestamp = Annotated[
    str,
    Field(
        pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$"
    ),
    AfterValidator(_timestamp),
]
HttpURL = Annotated[
    str, Field(pattern=r"^https?://[^\s/]+(?:/[^\s]*)?$", max_length=2048)
]
SourceMode = Literal["synthetic", "live_listings"]
ExecutionMode = Literal["illustrative", "recorded_real", "fresh_real"]
Variant = Literal["retrieval_only", "single_agent", "multi_agent"]
WorkMode = Literal["remote", "hybrid", "onsite"]
City = Literal[
    "Bengaluru",
    "Delhi",
    "Hyderabad",
    "Pune",
    "Mumbai",
    "Chennai",
    "San Francisco",
    "New York",
    "Toronto",
    "Vancouver",
]
TriState = Literal["pass", "fail", "unknown"]
TaskStatus = Literal[
    "queued",
    "running",
    "cancelling",
    "completed",
    "partial",
    "failed",
    "timed_out",
    "cancelled",
]
LegacyStatus = Literal["running", "completed", "partial", "failed"]
Stage = Literal[
    "queued",
    "discovery",
    "retrieval",
    "hydration",
    "matching",
    "verification",
    "finalizing",
]
TASK_TO_LEGACY = {
    "queued": "running",
    "running": "running",
    "cancelling": "running",
    "completed": "completed",
    "partial": "partial",
    "failed": "failed",
    "timed_out": "failed",
    "cancelled": "failed",
}
TERMINAL_TASKS = frozenset({"completed", "partial", "failed", "timed_out", "cancelled"})
TASK_TRANSITIONS = {
    "queued": ("running", "cancelled", "failed", "timed_out"),
    "running": ("cancelling", "completed", "partial", "failed", "timed_out"),
    "cancelling": ("cancelled", "completed", "partial", "failed", "timed_out"),
    **{state: () for state in sorted(TERMINAL_TASKS)},
}


class WebModel(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        strict=True,
        allow_inf_nan=False,
        hide_input_in_errors=True,
        validate_default=True,
    )

    @model_validator(mode="before")
    @classmethod
    def literal_types(cls, value):
        # Literal[True] / Literal[1] otherwise accept numerically equal 1 / True.
        if isinstance(value, dict):
            for name, field in cls.model_fields.items():
                if name in value and get_origin(field.annotation) is Literal:
                    options = get_args(field.annotation)
                    if not any(type(value[name]) is type(option) for option in options):
                        raise ValueError("Literal value has the wrong JSON type")
        return value


ErrorCode = Literal[
    "invalid_request",
    "unsupported_media_type",
    "upload_too_large",
    "not_found",
    "session_required",
    "session_expired",
    "session_revoked",
    "service_forbidden",
    "not_ready",
    "version_conflict",
    "profile_version_conflict",
    "already_confirmed",
    "idempotency_conflict",
    "operation_pending",
    "extraction_indeterminate",
    "queue_full",
    "quota_exceeded",
    "execution_disabled",
    "provider_unavailable",
    "extraction_failed",
    "deadline_exceeded",
    "worker_interrupted",
    "internal_error",
]
ERROR_MESSAGES = {
    "invalid_request": "Check the highlighted fields.",
    "unsupported_media_type": "Use text or a PDF file.",
    "upload_too_large": "The upload exceeds the published limit.",
    "not_found": "The requested resource is unavailable.",
    "session_required": "Start a session to continue.",
    "session_expired": "Your session expired. Start again to continue.",
    "session_revoked": "This session no longer has access.",
    "service_forbidden": "This request is not authorized.",
    "not_ready": "This operation is not ready.",
    "version_conflict": "Preferences changed. Review the current version.",
    "profile_version_conflict": "The profile changed. Review the current version.",
    "already_confirmed": "This profile is already confirmed.",
    "idempotency_conflict": "This operation key was used for different input.",
    "operation_pending": "This operation is still being processed.",
    "extraction_indeterminate": "Extraction outcome is uncertain. It will not retry automatically.",
    "queue_full": "The search queue is full. Try again later.",
    "quota_exceeded": "The operation limit has been reached.",
    "execution_disabled": "Fresh execution is currently unavailable.",
    "provider_unavailable": "The model service is unavailable. Your saved inputs are retained.",
    "extraction_failed": "Extraction failed. Try readable text or an unlocked PDF.",
    "deadline_exceeded": "The operation exceeded its time limit.",
    "worker_interrupted": "Execution was interrupted. It will not restart automatically.",
    "internal_error": "The operation could not be completed.",
}
ERROR_HTTP_STATUS = {
    "invalid_request": 422,
    "unsupported_media_type": 415,
    "upload_too_large": 413,
    "not_found": 404,
    "session_required": 401,
    "session_expired": 410,
    "session_revoked": 403,
    "service_forbidden": 403,
    "not_ready": 409,
    "version_conflict": 409,
    "profile_version_conflict": 409,
    "already_confirmed": 409,
    "idempotency_conflict": 409,
    "operation_pending": 409,
    "extraction_indeterminate": 409,
    "queue_full": 429,
    "quota_exceeded": 429,
    "execution_disabled": 503,
    "provider_unavailable": 502,
    "extraction_failed": 422,
    "deadline_exceeded": 504,
    "worker_interrupted": 503,
    "internal_error": 500,
}
ErrorField = Literal[
    "name",
    "raw_text",
    "file",
    "user_query",
    "hard_constraints",
    "soft_preferences",
    "confirmed_evidence_ids",
    "self_reported_skills",
    "expected_version",
    "idempotency_key",
    "source_mode",
    "system_variant",
]
FieldError = Literal[
    "required",
    "invalid",
    "too_long",
    "too_large",
    "unsupported",
    "duplicate",
    "conflict",
]


class SafeError(WebModel):
    code: ErrorCode
    message: Annotated[str, Field(max_length=200)]
    field_errors: dict[
        ErrorField, Annotated[list[FieldError], Field(min_length=1, max_length=5)]
    ] = Field(default_factory=dict)

    @model_validator(mode="after")
    def fixed_message(self):
        if self.message != ERROR_MESSAGES[self.code]:
            raise ValueError("Error message must match the safe code catalog")
        return self


class ErrorResponse(WebModel):
    error: SafeError
    request_id: Identifier
    retry_after_seconds: Annotated[int, Field(ge=1, le=86400)] | None = None
    current_preference_version: Version | None = None
    current_profile_version: Version | None = None
    operation_id: Identifier | None = None

    @model_validator(mode="after")
    def details(self):
        if (self.current_preference_version is not None) != (
            self.error.code == "version_conflict"
        ):
            raise ValueError("Version conflict requires current version only")
        if (self.current_profile_version is not None) != (
            self.error.code == "profile_version_conflict"
        ):
            raise ValueError("Profile conflict requires current profile version only")
        if self.retry_after_seconds is not None and self.error.code not in {
            "queue_full",
            "quota_exceeded",
            "operation_pending",
            "provider_unavailable",
        }:
            raise ValueError("Retry guidance is not valid for this error")
        if (
            self.error.code in {"queue_full", "quota_exceeded", "operation_pending"}
            and self.retry_after_seconds is None
        ):
            raise ValueError("Capacity/pending errors require retry guidance")
        if (
            self.error.code in {"operation_pending", "extraction_indeterminate"}
            and self.operation_id is None
        ):
            raise ValueError("Extraction reconciliation requires an operation ID")
        return self


UnavailableReason = Literal[
    "in_development",
    "not_configured",
    "not_ready",
    "disabled",
    "capacity",
    "quota",
    "not_recorded",
]


class Availability(WebModel):
    available: bool
    reason_code: UnavailableReason | None

    @model_validator(mode="after")
    def reason(self):
        if self.available != (self.reason_code is None):
            raise ValueError("Availability and reason disagree")
        return self


class SourceAvailability(Availability):
    source_mode: SourceMode

    @model_validator(mode="after")
    def no_live_listings(self):
        if self.source_mode == "live_listings" and (
            self.available or self.reason_code != "in_development"
        ):
            raise ValueError("Live listings are unavailable in v1")
        return self


class UploadLimits(WebModel):
    max_pdf_bytes: Literal[3145728] = WEB_MAX_PDF_BYTES
    max_request_bytes: Literal[3670016] = WEB_MAX_REQUEST_BYTES
    max_text_chars: Literal[100000] = 100_000
    max_name_chars: Literal[200] = 200
    accepted_media_types: Annotated[
        list[Literal["application/pdf"]], Field(min_length=1, max_length=1)
    ]


class ExtractionReadiness(WebModel):
    idempotency_ready: bool
    admission_ready: bool
    deadline_ready: bool
    deletion_ready: bool


class Capabilities(WebModel):
    contract_version: Literal[1] = CONTRACT_VERSION
    sources: Annotated[list[SourceAvailability], Field(min_length=2, max_length=2)]
    supported_variants: Annotated[list[Variant], Field(min_length=1, max_length=3)]
    supported_cities: Annotated[list[City], Field(min_length=1, max_length=10)]
    supported_work_modes: Annotated[list[WorkMode], Field(min_length=1, max_length=3)]
    remote_eligibility_scope: Literal["india"]
    upload_limits: UploadLimits
    fresh_execution: Availability
    fresh_extraction: Availability
    provider: Availability
    sample: Availability
    replay: Availability
    extraction_readiness: ExtractionReadiness
    queue: Availability
    budget: Availability

    @model_validator(mode="after")
    def consistent(self):
        if {s.source_mode for s in self.sources} != {"synthetic", "live_listings"}:
            raise ValueError("Both distinct source modes must be described")
        for values in (
            self.supported_variants,
            self.supported_cities,
            self.supported_work_modes,
        ):
            if len(set(values)) != len(values):
                raise ValueError("Duplicate capability values")
        if self.fresh_extraction.available and not (
            all(self.extraction_readiness.model_dump().values())
            and self.provider.available
            and self.budget.available
        ):
            raise ValueError("Fresh extraction requires all readiness gates")
        if self.fresh_execution.available and not (
            self.queue.available
            and self.budget.available
            and self.provider.available
            and any(s.source_mode == "synthetic" and s.available for s in self.sources)
        ):
            raise ValueError("Fresh execution requires source, queue and budget")
        return self


class SessionView(WebModel):
    session_id: Identifier
    created_at: Timestamp
    expires_at: Timestamp
    active_profile_id: Identifier | None
    active_task_id: Identifier | None
    selected_run_id: Identifier | None

    @model_validator(mode="after")
    def expiry(self):
        if datetime.fromisoformat(self.expires_at) <= datetime.fromisoformat(
            self.created_at
        ):
            raise ValueError("Session expiry must follow creation")
        return self


class SessionCreated(WebModel):
    """Private Python-to-gateway response; strip token before browser response."""

    session: SessionView
    session_token: SecretToken


class DeletionStatus(WebModel):
    status: Literal["pending", "deleted"]
    requested_at: Timestamp
    expires_at: Timestamp
    deleted_at: Timestamp | None
    work_drained: bool
    poll_after_ms: Annotated[int, Field(ge=250, le=10000)] | None

    @model_validator(mode="after")
    def complete(self):
        if self.status == "deleted":
            if (
                self.deleted_at is None
                or not self.work_drained
                or self.poll_after_ms is not None
            ):
                raise ValueError(
                    "Confirmed deletion requires drained work and completion time"
                )
            if datetime.fromisoformat(self.deleted_at) < datetime.fromisoformat(
                self.requested_at
            ):
                raise ValueError("Deletion cannot precede its request")
        elif self.deleted_at is not None or self.poll_after_ms is None:
            raise ValueError(
                "Pending deletion requires polling without a completion time"
            )
        if datetime.fromisoformat(self.expires_at) <= datetime.fromisoformat(
            self.requested_at
        ):
            raise ValueError("Receipt expiry must follow request")
        return self


class DeletionReceipt(WebModel):
    """Receipt only authorizes deletion-status reads, never session/resource access."""

    deletion: DeletionStatus
    receipt_token: SecretToken


class Provenance(WebModel):
    source_mode: SourceMode
    execution_mode: ExecutionMode
    model_ids: Annotated[list[ShortText], Field(max_length=3)]
    used_mock_fallback: bool
    recording_id: Identifier | None
    recorded_at: Timestamp | None

    @model_validator(mode="after")
    def truthful(self):
        recorded = self.execution_mode == "recorded_real"
        if recorded != (self.recording_id is not None and self.recorded_at is not None):
            raise ValueError("Recorded real execution requires recording identity/time")
        if not recorded and (
            self.recording_id is not None or self.recorded_at is not None
        ):
            raise ValueError("Only recordings carry recording metadata")
        if self.execution_mode != "illustrative" and (
            self.used_mock_fallback or not self.model_ids
        ):
            raise ValueError(
                "Real execution requires model provenance without mock fallback"
            )
        if self.execution_mode == "illustrative" and (
            not self.used_mock_fallback or self.model_ids
        ):
            raise ValueError(
                "Illustrative fixture output cannot claim measured model execution"
            )
        return self


class HardConstraints(WebModel):
    allowed_work_modes: Annotated[list[WorkMode], Field(min_length=1, max_length=3)]
    allowed_cities: Annotated[list[City], Field(max_length=10)]
    require_india_remote_if_remote: bool = True
    require_student_eligible: bool = True
    exclude_completed_degree_required: bool = True
    max_required_yoe: Nonnegative = 1.0
    excluded_keywords: Annotated[list[ShortText], Field(max_length=50)] = Field(
        default_factory=list
    )

    @model_validator(mode="after")
    def usable(self):
        if {"hybrid", "onsite"} & set(
            self.allowed_work_modes
        ) and not self.allowed_cities:
            raise ValueError("Office work requires at least one supported city")
        if len(set(self.allowed_work_modes)) != len(self.allowed_work_modes) or len(
            set(self.allowed_cities)
        ) != len(self.allowed_cities):
            raise ValueError("Duplicate preference choices")
        return self


class SoftPreferences(WebModel):
    target_roles: Annotated[list[ShortText], Field(max_length=50)]
    preferred_skills: Annotated[list[ShortText], Field(max_length=50)]
    prefer_startup: bool = False


class PreferenceState(WebModel):
    profile_id: Identifier
    version: Version
    hard_constraints: HardConstraints
    soft_preferences: SoftPreferences
    updated_at: Timestamp


class EvidenceRecord(WebModel):
    evidence_id: EvidenceId
    profile_id: Identifier
    skill: ShortText
    source_type: Literal[
        "resume_statement", "user_statement", "artifact_excerpt", "not_established"
    ]
    source_excerpt: Text
    source_id: SourceId
    verification_status: Literal["project_backed", "resume_claimed", "self_reported"]

    @model_validator(mode="after")
    def origin(self):
        if self.source_type == "user_statement":
            if (
                self.verification_status != "self_reported"
                or not self.source_id.startswith("user_statement_")
            ):
                raise ValueError("User statements must retain self-reported provenance")
        elif (
            self.source_id.startswith("user_statement_")
            or self.verification_status == "self_reported"
        ):
            raise ValueError("Self-reported provenance requires a user statement")
        if (self.source_type == "artifact_excerpt") != (
            self.verification_status == "project_backed"
        ):
            raise ValueError("Project-description provenance is inconsistent")
        return self


class ProfileTextInput(WebModel):
    name: ShortText
    raw_text: Text


class ProfilePDFInput(WebModel):
    """Multipart schema only; file bytes are validated by the future upload handler."""

    name: ShortText
    file: Annotated[str, Field(min_length=1, json_schema_extra={"format": "binary"})]


class SampleProfileInput(WebModel):
    sample_id: Literal["demo_student_v1"]


class UserStatement(WebModel):
    skill: ShortText
    statement: Annotated[
        str, Field(min_length=1, max_length=5000), AfterValidator(_nonblank)
    ]


class ConfirmInput(WebModel):
    hard_constraints: HardConstraints
    soft_preferences: SoftPreferences
    confirmed_evidence_ids: (
        Annotated[list[EvidenceId], Field(max_length=500)] | None
    ) = None
    self_reported_skills: Annotated[list[UserStatement], Field(max_length=50)] = Field(
        default_factory=list
    )

    @model_validator(mode="after")
    def unique(self):
        ids = self.confirmed_evidence_ids or []
        skills = [s.skill.strip().casefold() for s in self.self_reported_skills]
        if len(set(ids)) != len(ids) or len(set(skills)) != len(skills):
            raise ValueError("Duplicate evidence or self-reported skill")
        return self


class HardPatch(WebModel):
    allowed_work_modes: (
        Annotated[list[WorkMode], Field(min_length=1, max_length=3)] | None
    ) = None
    allowed_cities: Annotated[list[City], Field(max_length=10)] | None = None
    require_india_remote_if_remote: bool | None = None
    require_student_eligible: bool | None = None
    exclude_completed_degree_required: bool | None = None
    max_required_yoe: Nonnegative | None = None
    excluded_keywords: Annotated[list[ShortText], Field(max_length=50)] | None = None

    @model_validator(mode="after")
    def provided(self):
        if not self.model_fields_set or any(
            getattr(self, key) is None for key in self.model_fields_set
        ):
            raise ValueError("Patch requires at least one non-null supplied field")
        return self


class SoftPatch(WebModel):
    target_roles: Annotated[list[ShortText], Field(max_length=50)] | None = None
    preferred_skills: Annotated[list[ShortText], Field(max_length=50)] | None = None
    prefer_startup: bool | None = None

    @model_validator(mode="after")
    def provided(self):
        if not self.model_fields_set or any(
            getattr(self, key) is None for key in self.model_fields_set
        ):
            raise ValueError("Patch requires at least one non-null supplied field")
        return self


class PreferencePatch(WebModel):
    expected_version: Version
    reason: Annotated[
        str, Field(min_length=1, max_length=1000), AfterValidator(_nonblank)
    ]
    hard_constraints: HardPatch | None = None
    soft_preferences: SoftPatch | None = None

    @model_validator(mode="after")
    def nonempty(self):
        if self.hard_constraints is None and self.soft_preferences is None:
            raise ValueError("A preference patch is required")
        if any(getattr(self, key) is None for key in self.model_fields_set):
            raise ValueError("Omit unsupplied fields instead of sending null")
        return self


class ProfileView(WebModel):
    profile_id: Identifier
    name: ShortText
    profile_version: Version
    is_confirmed: bool
    evidence: Annotated[list[EvidenceRecord], Field(max_length=500)]
    preferences: PreferenceState | None
    origin: Literal["personal", "sample"]
    extraction_operation_id: Identifier | None

    @model_validator(mode="after")
    def consistent(self):
        if self.is_confirmed != (self.preferences is not None):
            raise ValueError("Confirmed profiles require preferences")
        if self.preferences and self.preferences.profile_id != self.profile_id:
            raise ValueError("Preferences must belong to the profile")
        ids = [e.evidence_id for e in self.evidence]
        if len(set(ids)) != len(ids) or any(
            e.profile_id != self.profile_id for e in self.evidence
        ):
            raise ValueError("Evidence must be unique and owned by the profile")
        if (self.origin == "personal") != (self.extraction_operation_id is not None):
            raise ValueError("Only personal extraction carries an operation ID")
        return self


class ExtractionPreview(WebModel):
    profile_id: Identifier
    profile_version: Version
    available: bool
    text: Annotated[str, Field(max_length=100_000)] | None
    truncated: bool
    origin: Literal[
        "pasted_text",
        "pdf_text",
        "vision_transcription",
        "fictional_sample",
        "unavailable",
    ]

    @model_validator(mode="after")
    def availability(self):
        if self.available != (self.text is not None) or self.available == (
            self.origin == "unavailable"
        ):
            raise ValueError("Preview availability and provenance disagree")
        if not self.available and self.truncated:
            raise ValueError("Unavailable preview cannot claim truncation")
        return self


class ExtractionOperation(WebModel):
    operation_id: Identifier
    status: Literal["pending", "succeeded", "failed", "indeterminate"]
    profile_id: Identifier | None
    error: SafeError | None
    retry_allowed: Literal[False] = False
    poll_after_ms: Annotated[int, Field(ge=250, le=10000)] | None

    @model_validator(mode="after")
    def result(self):
        if (self.status == "succeeded") != (self.profile_id is not None):
            raise ValueError("Only successful extraction has a profile ID")
        if (self.status == "pending") != (self.poll_after_ms is not None):
            raise ValueError("Only pending operations are polled")
        if (self.status in {"failed", "indeterminate"}) != (self.error is not None):
            raise ValueError("Unsuccessful terminal extraction requires a safe error")
        if (
            self.status == "indeterminate"
            and self.error.code != "extraction_indeterminate"
        ):
            raise ValueError("Indeterminate outcome must be explicit")
        return self


class SearchTaskInput(WebModel):
    profile_id: Identifier
    expected_profile_version: Version
    expected_preference_version: Version
    user_query: Annotated[
        str, Field(min_length=1, max_length=4000), AfterValidator(_nonblank)
    ]
    system_variant: Variant
    source_mode: Literal["synthetic"]
    timeout_seconds: Annotated[float, Field(gt=0, le=120)] = 120.0


class SearchTask(WebModel):
    task_id: Identifier
    run_id: Identifier
    profile_id: Identifier
    profile_version: Version
    preference_version: Version
    status: TaskStatus
    legacy_status: LegacyStatus
    active_stage: Stage | None
    cancellation_requested: bool
    last_event_seq: Count
    created_at: Timestamp
    started_at: Timestamp | None
    finished_at: Timestamp | None
    poll_after_ms: Annotated[int, Field(ge=250, le=10000)] | None
    error: SafeError | None
    provenance: Provenance

    @model_validator(mode="after")
    def lifecycle(self):
        terminal = self.status in TERMINAL_TASKS
        if self.legacy_status != TASK_TO_LEGACY[self.status]:
            raise ValueError("Legacy status mapping disagrees")
        if terminal != (self.finished_at is not None) or terminal != (
            self.poll_after_ms is None
        ):
            raise ValueError("Terminal state requires finished time and no polling")
        if terminal and self.active_stage is not None:
            raise ValueError("Terminal task has no active stage")
        if not terminal and self.active_stage is None:
            raise ValueError("Pending task requires an active stage")
        if self.status == "queued" and (
            self.active_stage != "queued"
            or self.started_at is not None
            or self.cancellation_requested
        ):
            raise ValueError("Queued task cannot have started/cancelling state")
        if (
            self.status in {"running", "cancelling", "completed", "partial"}
            and self.started_at is None
        ):
            raise ValueError("Started task requires started time")
        if self.status in {"running", "cancelling"} and self.active_stage == "queued":
            raise ValueError("Active execution cannot remain at queued stage")
        if (
            self.status in {"cancelling", "cancelled"}
            and not self.cancellation_requested
        ):
            raise ValueError("Cancellation state requires a request")
        if self.status == "running" and self.cancellation_requested:
            raise ValueError("Cancellation request must move running to cancelling")
        if self.status in {"failed", "timed_out"} and self.error is None:
            raise ValueError("Failed tasks require a safe reason")
        if (
            self.status not in {"failed", "timed_out", "partial"}
            and self.error is not None
        ):
            raise ValueError("Error contradicts task state")
        if self.status == "timed_out" and self.error.code != "deadline_exceeded":
            raise ValueError("Timeout reason must be explicit")
        times = [
            datetime.fromisoformat(t)
            for t in (self.created_at, self.started_at, self.finished_at)
            if t is not None
        ]
        if times != sorted(times):
            raise ValueError("Task times are out of order")
        if (
            self.provenance.source_mode != "synthetic"
            or self.provenance.execution_mode == "recorded_real"
        ):
            raise ValueError("Queued tasks cannot represent a replay or live listings")
        return self


Gate = Literal[
    "listing_status",
    "work_mode_and_location",
    "student_eligibility",
    "experience_limit",
    "internal_consistency",
]


class GateOutcome(WebModel):
    job_id: JobId
    field: Gate
    result: TriState


class EventSummary(WebModel):
    candidate_count: Annotated[int, Field(ge=0, le=10)] | None = None
    correction_count: Annotated[int, Field(ge=0, le=1)] | None = None
    model_calls: Annotated[int, Field(ge=0, le=8)] | None = None
    usage_complete: bool | None = None
    gate_outcomes: Annotated[list[GateOutcome], Field(max_length=50)] = Field(
        default_factory=list
    )
    reason_code: (
        Literal[
            "no_candidates",
            "constraints_failed",
            "needs_review",
            "correction_required",
            "provider_unavailable",
            "deadline_exceeded",
            "worker_interrupted",
            "user_cancelled",
            "session_deleted",
        ]
        | None
    ) = None


EventKind = Literal[
    "task_queued",
    "task_started",
    "stage_started",
    "stage_completed",
    "correction_requested",
    "task_completed",
    "task_partial",
    "task_failed",
    "task_timed_out",
    "task_cancelled",
]


class ProgressEvent(WebModel):
    contract_version: Literal[1] = CONTRACT_VERSION
    task_id: Identifier
    run_id: Identifier
    seq: Version
    stage: Stage
    attempt: Annotated[int, Field(ge=0, le=1)]
    kind: EventKind
    occurred_at: Timestamp
    duration_ms: Nonnegative
    summary: EventSummary

    @model_validator(mode="after")
    def semantics(self):
        if self.kind == "task_queued" and (self.stage != "queued" or self.attempt != 0):
            raise ValueError("Queued event must be initial queued stage")
        if self.kind == "task_started" and self.stage != "discovery":
            raise ValueError("Task start begins discovery")
        if self.kind in {"stage_started", "stage_completed"} and self.stage == "queued":
            raise ValueError("Queued is not an execution stage")
        if self.kind == "correction_requested" and (
            self.stage != "verification" or self.attempt != 1
        ):
            raise ValueError("Correction must identify verification and attempt one")
        if (
            self.kind
            in {
                "task_completed",
                "task_partial",
                "task_failed",
                "task_timed_out",
                "task_cancelled",
            }
            and self.stage != "finalizing"
        ):
            raise ValueError("Terminal events use finalizing stage")
        if self.attempt == 1 and self.stage not in {
            "matching",
            "verification",
            "finalizing",
        }:
            raise ValueError(
                "Only matching/verification/finalizing can be a correction attempt"
            )
        return self


class EventPage(WebModel):
    task_id: Identifier
    after_seq: Count
    events: Annotated[list[ProgressEvent], Field(max_length=100)]
    next_after_seq: Count
    has_more: bool

    @model_validator(mode="after")
    def ordered(self):
        seqs = [e.seq for e in self.events]
        if (
            any(e.task_id != self.task_id for e in self.events)
            or seqs != sorted(set(seqs))
            or any(s <= self.after_seq for s in seqs)
        ):
            raise ValueError(
                "Events must belong to task and strictly increase after cursor"
            )
        if self.next_after_seq != (seqs[-1] if seqs else self.after_seq):
            raise ValueError("Cursor must identify the last returned event")
        if self.has_more and not self.events:
            raise ValueError("An empty page cannot advance pagination")
        if len({e.run_id for e in self.events}) > 1:
            raise ValueError("One task cannot mix run identities")
        return self


class ConstraintCheck(WebModel):
    field: Gate
    result: TriState
    reason: Text
    source_excerpt_ids: Annotated[list[ExcerptId], Field(max_length=100)]


class SupportedMatch(WebModel):
    requirement: Text
    candidate_evidence_ids: Annotated[
        list[EvidenceId], Field(min_length=1, max_length=500)
    ]
    job_excerpt_ids: Annotated[list[ExcerptId], Field(min_length=1, max_length=100)]
    explanation: Text
    is_self_reported_only: bool = False


class JobAssessment(WebModel):
    job_id: JobId
    title: ShortText
    company: ShortText
    source_url: HttpURL
    captured_at: Timestamp
    decision: Literal["accept", "needs_review", "reject", "revise"]
    supported_matches: Annotated[list[SupportedMatch], Field(max_length=100)]
    gaps: Annotated[list[Text], Field(max_length=100)]
    unknowns: Annotated[list[Text], Field(max_length=100)]
    constraint_checks: Annotated[
        list[ConstraintCheck], Field(min_length=5, max_length=5)
    ]
    internal_rank_score: float = 0.0

    @model_validator(mode="after")
    def gates(self):
        if len({c.field for c in self.constraint_checks}) != 5:
            raise ValueError("Exactly five distinct deterministic gates are required")
        if self.decision == "accept" and any(
            c.result != "pass" for c in self.constraint_checks
        ):
            raise ValueError("Acceptance cannot override fail or unknown gates")
        ids = [i for c in self.constraint_checks for i in c.source_excerpt_ids]
        ids += [i for m in self.supported_matches for i in m.job_excerpt_ids]
        if any(i.rsplit("_ex_", 1)[0] != self.job_id for i in ids):
            raise ValueError("Job citations must reference the assessed job")
        return self


class RejectedJob(WebModel):
    job_id: JobId
    title: ShortText
    company: ShortText
    similarity_score: float
    failed_constraints: Annotated[
        list[ConstraintCheck], Field(min_length=1, max_length=5)
    ]
    rejection_summary: Text

    @model_validator(mode="after")
    def failed(self):
        if any(c.result != "fail" for c in self.failed_constraints):
            raise ValueError("Rejected counterfactual requires failed constraints")
        if any(
            i.rsplit("_ex_", 1)[0] != self.job_id
            for c in self.failed_constraints
            for i in c.source_excerpt_ids
        ):
            raise ValueError("Rejected job citations must be scoped to that job")
        return self


class SearchResult(WebModel):
    task_id: Identifier
    run_id: Identifier
    profile_id: Identifier
    profile_version: Version
    preference_version: Version
    query: Annotated[
        str, Field(min_length=1, max_length=4000), AfterValidator(_nonblank)
    ]
    system_variant: Variant
    status: Literal["completed", "partial", "failed"]
    shortlist: Annotated[list[JobAssessment], Field(max_length=5)]
    needs_review_list: Annotated[list[JobAssessment], Field(max_length=10)]
    rejected_counterfactuals: Annotated[list[RejectedJob], Field(max_length=10)]
    latency_ms: Nonnegative
    total_tokens: Count | None
    estimated_cost_usd: Nonnegative | None
    used_mock_fallback: bool
    created_at: Timestamp
    usage_complete: bool
    provenance: Provenance

    @model_validator(mode="after")
    def buckets_and_usage(self):
        if any(j.decision != "accept" for j in self.shortlist) or any(
            j.decision != "needs_review" for j in self.needs_review_list
        ):
            raise ValueError("Result decision disagrees with bucket")
        ids = [
            j.job_id
            for j in self.shortlist
            + self.needs_review_list
            + self.rejected_counterfactuals
        ]
        if len(set(ids)) != len(ids):
            raise ValueError("Result jobs cannot appear in multiple buckets")
        if self.used_mock_fallback != self.provenance.used_mock_fallback:
            raise ValueError("Mock provenance disagrees")
        if self.usage_complete and (
            self.total_tokens is None or self.estimated_cost_usd is None
        ):
            raise ValueError("Complete usage requires known totals")
        if not self.usage_complete and (
            self.total_tokens is not None or self.estimated_cost_usd is not None
        ):
            raise ValueError("Incomplete totals must be null, never fabricated zeros")
        return self


class JobSource(WebModel):
    job_id: JobId
    title: ShortText
    company: ShortText
    source_url: HttpURL
    captured_at: Timestamp
    content_sha256: Hash
    source_status: Literal["active", "closed"]
    norm_work_mode: Literal["remote", "hybrid", "onsite", "unknown"]
    norm_remote_region: Literal[
        "india_eligible", "global_remote", "non_india_restricted", "unknown"
    ]
    norm_cities: list[City]
    norm_student_eligible: bool | None
    norm_degree_completed_required: bool | None
    norm_min_yoe: Nonnegative | None
    constraint_checks: Annotated[
        list[ConstraintCheck], Field(min_length=5, max_length=5)
    ]
    excerpts: Annotated[dict[ExcerptId, Text], Field(max_length=500)]

    @model_validator(mode="after")
    def source_scope(self):
        if any(key.rsplit("_ex_", 1)[0] != self.job_id for key in self.excerpts):
            raise ValueError("Excerpt keys must belong to their job")
        if len({c.field for c in self.constraint_checks}) != 5:
            raise ValueError("Job source requires all five gates")
        if any(
            i not in self.excerpts
            for c in self.constraint_checks
            for i in c.source_excerpt_ids
        ):
            raise ValueError(
                "Pinned gate citations must resolve in pinned job excerpts"
            )
        return self


class UnavailableReference(WebModel):
    reference_id: EvidenceId | ExcerptId
    reason_code: Literal["not_in_snapshot", "source_unavailable", "redacted"]


class EvidenceSnapshot(WebModel):
    run_id: Identifier
    profile_id: Identifier
    profile_version: Version
    preference_version: Version
    corpus_sha256: Hash
    candidate_content_sha256: Hash
    captured_at: Timestamp
    provenance: Provenance
    candidate_evidence: Annotated[
        dict[EvidenceId, EvidenceRecord], Field(max_length=500)
    ]
    jobs: Annotated[dict[JobId, JobSource], Field(max_length=10)]
    unavailable_references: Annotated[list[UnavailableReference], Field(max_length=500)]

    @model_validator(mode="after")
    def identities(self):
        if any(
            key != e.evidence_id or e.profile_id != self.profile_id
            for key, e in self.candidate_evidence.items()
        ):
            raise ValueError("Evidence keys and profile ownership must match")
        if any(key != j.job_id for key, j in self.jobs.items()):
            raise ValueError("Job map keys must match identity")
        refs = set(self.candidate_evidence) | {
            k for j in self.jobs.values() for k in j.excerpts
        }
        missing = [r.reference_id for r in self.unavailable_references]
        if len(set(missing)) != len(missing) or refs & set(missing):
            raise ValueError(
                "Unavailable references must be unique and actually unavailable"
            )
        return self


class TraceResponse(WebModel):
    """Web-safe counters/events only; private excerpts have their own endpoint."""

    run_id: Identifier
    task_id: Identifier
    page: EventPage

    @model_validator(mode="after")
    def scoped(self):
        if self.page.task_id != self.task_id or any(
            e.run_id != self.run_id for e in self.page.events
        ):
            raise ValueError("Trace page must belong to the requested task/run")
        return self


class FeedbackInput(WebModel):
    run_id: Identifier
    job_id: JobId
    relevance: Literal["relevant", "not_relevant"]


class FeedbackResponse(FeedbackInput):
    feedback_id: Identifier


MetricName = Literal[
    "relevant_at_5",
    "returned_precision",
    "hard_constraint_violation_rate",
    "unknown_handling_accuracy",
    "unsupported_claim_rate",
    "memory_correctness",
    "abstention_accuracy",
    "latency_median_ms",
    "latency_p95_ms",
    "tokens_per_search",
    "cost_per_search_usd",
]


class Metric(WebModel):
    value: Nonnegative | None
    numerator: Count | None
    denominator: Count | None
    sample_size: Count
    unit: Literal["ratio", "milliseconds", "tokens", "usd"]
    missing_reason: Literal["no_coverage", "pending_review", "incomplete_usage"] | None

    @model_validator(mode="after")
    def measurement(self):
        if (self.value is None) != (self.missing_reason is not None):
            raise ValueError("Missing measurements require an explicit reason")
        if self.value is not None and self.sample_size == 0:
            raise ValueError("Measured metrics need nonzero coverage")
        if self.unit == "ratio":
            if (
                self.numerator is None
                or self.denominator is None
                or self.numerator > self.denominator
            ):
                raise ValueError("Ratios require valid exact denominators")
            if self.denominator == 0 and self.value is not None:
                raise ValueError("Zero denominator is unmeasured")
            if (
                self.value is not None
                and abs(self.value - self.numerator / self.denominator) > 1e-9
            ):
                raise ValueError("Ratio value must agree with exact counts")
        elif self.numerator is not None or self.denominator is not None:
            raise ValueError("Non-ratio metrics use sample_size, not ratio counts")
        return self


class EvaluationSnapshot(WebModel):
    contract_version: Literal[1] = CONTRACT_VERSION
    generated_at: Timestamp
    source_sha256: Hash
    dataset_sha256: Hash
    execution_dataset_sha256: Hash
    configuration_sha256: Hash | None
    model_ids: Annotated[list[ShortText], Field(min_length=1, max_length=3)]
    is_live_run: Literal[True]
    used_mock_fallback: Literal[False]
    complete: bool
    eligible_for_final_report: bool
    gold_human_review_complete: bool
    claim_review_complete: bool
    usage_complete: bool
    expected_searches: Version
    recorded_attempts: Count
    completed_attempts: Count
    partial_attempts: Count
    failed_attempts: Count
    held_out_attempts: Count
    metrics: dict[Variant, dict[MetricName, Metric]]

    @model_validator(mode="after")
    def coverage(self):
        if (
            self.recorded_attempts
            != self.completed_attempts + self.partial_attempts + self.failed_attempts
        ):
            raise ValueError("Attempt statuses must sum to recorded coverage")
        if (
            self.recorded_attempts > self.expected_searches
            or self.held_out_attempts > self.recorded_attempts
        ):
            raise ValueError("Coverage exceeds its denominator")
        if self.complete and self.recorded_attempts != self.expected_searches:
            raise ValueError("Incomplete coverage cannot claim complete")
        if self.eligible_for_final_report and not (
            self.complete
            and self.gold_human_review_complete
            and self.claim_review_complete
            and self.usage_complete
        ):
            raise ValueError(
                "Final report eligibility requires every review/completeness gate"
            )
        if set(self.metrics) != {"retrieval_only", "single_agent", "multi_agent"}:
            raise ValueError("All three variants need explicit measurement maps")
        return self


class Replay(WebModel):
    scenario_slug: Annotated[
        str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=80)
    ]
    title: ShortText
    contains_personal_data: Literal[False]
    approved_for_publication: Literal[True]
    result: SearchResult
    evidence: EvidenceSnapshot
    events: Annotated[list[ProgressEvent], Field(max_length=100)]

    @model_validator(mode="after")
    def snapshot(self):
        result, evidence = self.result, self.evidence
        if (
            result.provenance.execution_mode == "fresh_real"
            or result.provenance.source_mode != "synthetic"
        ):
            raise ValueError(
                "Public replay must be recorded/illustrative on fictional data"
            )
        if result.provenance != evidence.provenance:
            raise ValueError("Replay evidence and execution provenance disagree")
        for field in ("run_id", "profile_id", "profile_version", "preference_version"):
            if getattr(result, field) != getattr(evidence, field):
                raise ValueError("Replay must use the exact pinned evidence snapshot")
        seqs = [e.seq for e in self.events]
        if seqs != sorted(set(seqs)) or any(
            e.run_id != result.run_id or e.task_id != result.task_id
            for e in self.events
        ):
            raise ValueError("Replay events must be ordered and scoped")
        refs = set(evidence.candidate_evidence) | {
            k for j in evidence.jobs.values() for k in j.excerpts
        }
        refs |= {r.reference_id for r in evidence.unavailable_references}
        citations = {
            i
            for j in result.shortlist + result.needs_review_list
            for m in j.supported_matches
            for i in m.candidate_evidence_ids + m.job_excerpt_ids
        }
        citations |= {
            i
            for j in result.shortlist + result.needs_review_list
            for c in j.constraint_checks
            for i in c.source_excerpt_ids
        }
        citations |= {
            i
            for j in result.rejected_counterfactuals
            for c in j.failed_constraints
            for i in c.source_excerpt_ids
        }
        if not citations <= refs:
            raise ValueError(
                "Replay citations need exact sources or explicit unavailable diagnostics"
            )
        return self


# Export roots: nested DTOs appear automatically in $defs. Never import app.main.
CONTRACT_MODELS = (
    Capabilities,
    ErrorResponse,
    SessionView,
    SessionCreated,
    DeletionStatus,
    DeletionReceipt,
    ProfileTextInput,
    ProfilePDFInput,
    SampleProfileInput,
    ConfirmInput,
    PreferencePatch,
    PreferenceState,
    ProfileView,
    ExtractionPreview,
    ExtractionOperation,
    SearchTaskInput,
    SearchTask,
    ProgressEvent,
    EventPage,
    SearchResult,
    EvidenceSnapshot,
    TraceResponse,
    FeedbackInput,
    FeedbackResponse,
    EvaluationSnapshot,
    Replay,
)


def planned_routes() -> list[dict]:
    """Single catalog for the exporter; status codes are intended behavior only."""
    specs = [
        ("GET", "/capabilities", None, "Capabilities", [200], "public", False),
        ("POST", "/sessions", None, "SessionCreated", [201], "gateway", False),
        ("GET", "/session", None, "SessionView", [200], "session", False),
        ("DELETE", "/session", None, "DeletionReceipt", [200, 202], "session", True),
        (
            "GET",
            "/session/deletion",
            None,
            "DeletionStatus",
            [200, 202],
            "deletion_receipt",
            False,
        ),
        (
            "POST",
            "/profiles",
            "ProfileTextInput|ProfilePDFInput",
            "ProfileView",
            [201],
            "session",
            True,
        ),
        (
            "POST",
            "/profiles/sample",
            "SampleProfileInput",
            "ProfileView",
            [201],
            "session",
            True,
        ),
        ("GET", "/profiles/{profile_id}", None, "ProfileView", [200], "session", False),
        (
            "GET",
            "/profiles/{profile_id}/extraction",
            None,
            "ExtractionPreview",
            [200],
            "session",
            False,
        ),
        (
            "GET",
            "/profile-operations/{operation_id}",
            None,
            "ExtractionOperation",
            [200],
            "session",
            False,
        ),
        (
            "POST",
            "/profiles/{profile_id}/confirm",
            "ConfirmInput",
            "ProfileView",
            [200],
            "session",
            True,
        ),
        (
            "PATCH",
            "/profiles/{profile_id}/preferences",
            "PreferencePatch",
            "PreferenceState",
            [200],
            "session",
            True,
        ),
        (
            "POST",
            "/search-tasks",
            "SearchTaskInput",
            "SearchTask",
            [202],
            "session",
            True,
        ),
        ("GET", "/search-tasks/{task_id}", None, "SearchTask", [200], "session", False),
        (
            "GET",
            "/search-tasks/{task_id}/events",
            None,
            "EventPage",
            [200],
            "session",
            False,
        ),
        (
            "POST",
            "/search-tasks/{task_id}/cancel",
            None,
            "SearchTask",
            [200, 202],
            "session",
            True,
        ),
        ("GET", "/searches/{run_id}", None, "SearchResult", [200], "session", False),
        (
            "GET",
            "/searches/{run_id}/evidence",
            None,
            "EvidenceSnapshot",
            [200],
            "session",
            False,
        ),
        (
            "GET",
            "/searches/{run_id}/trace",
            None,
            "TraceResponse",
            [200],
            "session",
            False,
        ),
        (
            "POST",
            "/feedback",
            "FeedbackInput",
            "FeedbackResponse",
            [201],
            "session",
            True,
        ),
    ]
    return [
        {
            "method": method,
            "path": "/web/v1" + path,
            "request": request,
            "response": response,
            "browser_response": {
                "SessionCreated": "SessionView",
                "DeletionReceipt": "DeletionStatus",
            }.get(response, response),
            "success_statuses": statuses,
            "authority": authority,
            "idempotency_key_required": key,
            "status": "planned",
        }
        for method, path, request, response, statuses, authority, key in specs
    ]
