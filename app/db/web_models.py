"""Additive web ownership; legacy core columns remain unchanged."""

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.models import Base


class WebSessionORM(Base):
    __tablename__ = "web_sessions"
    __table_args__ = (
        CheckConstraint("expires_at > created_at", name="ck_web_session_expiry"),
        CheckConstraint(
            "deleted_at IS NULL OR (revoked_at IS NOT NULL AND work_drained = true)",
            name="ck_web_session_deleted",
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deletion_requested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    deletion_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    deletion_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    work_drained: Mapped[bool] = mapped_column(Boolean, default=False)


class WebProfileOwnershipORM(Base):
    __tablename__ = "web_profile_ownership"

    profile_id: Mapped[str] = mapped_column(
        ForeignKey("candidate_profiles.id"), primary_key=True
    )
    session_id: Mapped[str] = mapped_column(ForeignKey("web_sessions.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class WebProfileExtractionORM(Base):
    __tablename__ = "web_profile_extractions"
    __table_args__ = (
        CheckConstraint(
            "(origin = 'fictional_sample' AND operation_id IS NULL) OR "
            "(origin IN ('pasted_text', 'pdf_text', 'vision_transcription', 'unavailable') "
            "AND operation_id IS NOT NULL)",
            name="ck_web_profile_extraction_origin",
        ),
    )

    profile_id: Mapped[str] = mapped_column(
        ForeignKey("candidate_profiles.id", ondelete="CASCADE"), primary_key=True
    )
    origin: Mapped[str] = mapped_column(String)
    operation_id: Mapped[str | None] = mapped_column(String, unique=True)


class WebRunSnapshotORM(Base):
    __tablename__ = "web_run_snapshots"

    run_id: Mapped[str] = mapped_column(
        ForeignKey("search_runs.run_id", ondelete="CASCADE"), primary_key=True
    )
    task_id: Mapped[str] = mapped_column(String, unique=True)
    provenance: Mapped[dict] = mapped_column(JSONB)
    evidence: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    trace: Mapped[dict] = mapped_column(JSONB)
    usage_receipts: Mapped[list[dict] | None] = mapped_column(JSONB(none_as_null=True))
    usage_complete: Mapped[bool | None] = mapped_column(Boolean)


class WebMutationORM(Base):
    __tablename__ = "web_mutations"
    __table_args__ = (
        UniqueConstraint("session_id", "operation", "key", name="uq_web_mutation_key"),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("web_sessions.id", ondelete="CASCADE")
    )
    operation: Mapped[str] = mapped_column(String)
    key: Mapped[str] = mapped_column(String(128))
    digest: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String)
    resource_id: Mapped[str | None] = mapped_column(String)
    response: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))


class WebSearchTaskORM(Base):
    __tablename__ = "web_search_tasks"
    __table_args__ = (
        Index(
            "ix_web_tasks_one_active_per_session",
            "session_id",
            unique=True,
            postgresql_where=text("status IN ('queued', 'running', 'cancelling')"),
        ),
        Index("ix_web_tasks_queue", "status", "created_at", "id"),
        CheckConstraint(
            "status IN ('queued', 'running', 'cancelling', 'completed', "
            "'partial', 'failed', 'timed_out', 'cancelled')",
            name="ck_web_task_status",
        ),
    )

    id: Mapped[str] = mapped_column(String, primary_key=True)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("web_sessions.id", ondelete="CASCADE")
    )
    profile_id: Mapped[str] = mapped_column(
        ForeignKey("candidate_profiles.id", ondelete="CASCADE")
    )
    run_id: Mapped[str] = mapped_column(
        ForeignKey("search_runs.run_id", ondelete="CASCADE"), unique=True
    )
    mutation_id: Mapped[str] = mapped_column(
        ForeignKey("web_mutations.id", ondelete="CASCADE"), unique=True
    )
    status: Mapped[str] = mapped_column(String)
    source_mode: Mapped[str] = mapped_column(String)
    active_stage: Mapped[str | None] = mapped_column(String)
    input_snapshot: Mapped[dict] = mapped_column(JSONB)
    provenance: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    deadline_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    worker_id: Mapped[str | None] = mapped_column(String)
    cancellation_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    last_event_seq: Mapped[int] = mapped_column(Integer, default=0)
    error_code: Mapped[str | None] = mapped_column(String)


class WebTaskEventORM(Base):
    __tablename__ = "web_task_events"

    task_id: Mapped[str] = mapped_column(
        ForeignKey("web_search_tasks.id", ondelete="CASCADE"), primary_key=True
    )
    seq: Mapped[int] = mapped_column(Integer, primary_key=True)
    payload: Mapped[dict] = mapped_column(JSONB)


class WebQuotaORM(Base):
    __tablename__ = "web_quotas"

    day: Mapped[date] = mapped_column(Date, primary_key=True)
    operation: Mapped[str] = mapped_column(String, primary_key=True)
    scope: Mapped[str] = mapped_column(String, primary_key=True)
    count: Mapped[int] = mapped_column(Integer)


class WebExtractionORM(Base):
    __tablename__ = "web_extractions"
    __table_args__ = (
        Index(
            "ix_web_one_extraction",
            "status",
            unique=True,
            postgresql_where=text("status = 'pending'"),
        ),
    )

    id: Mapped[str] = mapped_column(
        ForeignKey("web_mutations.id", ondelete="CASCADE"), primary_key=True
    )
    session_id: Mapped[str] = mapped_column(
        ForeignKey("web_sessions.id", ondelete="CASCADE")
    )
    status: Mapped[str] = mapped_column(String)
    deadline_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    cancellation_requested: Mapped[bool] = mapped_column(Boolean, default=False)
    error_code: Mapped[str | None] = mapped_column(String)
    profile_id: Mapped[str | None] = mapped_column(String)
    usage: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))


class WebWorkerStateORM(Base):
    __tablename__ = "web_worker_state"

    name: Mapped[str] = mapped_column(String, primary_key=True)
    worker_id: Mapped[str] = mapped_column(String)
    polled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    paid_ready: Mapped[bool] = mapped_column(Boolean)
    backend_pid: Mapped[int] = mapped_column(Integer)
