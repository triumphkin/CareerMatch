"""Frozen core_baseline schema; never import evolving application metadata."""

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "core_baseline"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    from scripts.check_db_baseline import check_empty

    check_empty(op.get_bind())
    op.create_table(
        "candidate_profiles",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("raw_resume_text", sa.Text(), nullable=False),
        sa.Column("profile_version", sa.Integer(), nullable=False),
        sa.Column("is_confirmed", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("profile_version >= 1", name="ck_profiles_version_positive"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "jobs",
        sa.Column("job_id", sa.String(), nullable=False),
        sa.Column("source_url", sa.Text(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("company", sa.String(), nullable=False),
        sa.Column("raw_description", sa.Text(), nullable=False),
        sa.Column("excerpts", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("norm_work_mode", sa.String(), nullable=False),
        sa.Column("norm_remote_region", sa.String(), nullable=False),
        sa.Column(
            "norm_cities", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("norm_student_eligible", sa.Boolean(), nullable=True),
        sa.Column("norm_degree_completed_required", sa.Boolean(), nullable=True),
        sa.Column("norm_min_yoe", sa.Float(), nullable=True),
        sa.Column(
            "constraint_excerpts",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("search_tsv", postgresql.TSVECTOR(), nullable=True),
        sa.CheckConstraint(
            "norm_min_yoe >= 0 AND norm_min_yoe < 'Infinity'::float8",
            name="ck_jobs_min_yoe_nonnegative_finite",
        ),
        sa.CheckConstraint(
            "norm_remote_region IN ('india_eligible', 'global_remote', 'non_india_restricted', 'unknown')",
            name="ck_jobs_remote_region",
        ),
        sa.CheckConstraint(
            "norm_work_mode IN ('remote', 'hybrid', 'onsite', 'unknown')",
            name="ck_jobs_work_mode",
        ),
        sa.PrimaryKeyConstraint("job_id"),
    )
    op.create_table(
        "candidate_evidence",
        sa.Column("evidence_id", sa.String(), nullable=False),
        sa.Column("profile_id", sa.String(), nullable=False),
        sa.Column("skill", sa.String(), nullable=False),
        sa.Column("source_type", sa.String(), nullable=False),
        sa.Column("verification_status", sa.String(), nullable=False),
        sa.Column("source_excerpt", sa.Text(), nullable=False),
        sa.Column("source_id", sa.String(), nullable=False),
        sa.Column("profile_version", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "source_type IN ('resume_statement', 'user_statement', 'artifact_excerpt', 'not_established')",
            name="ck_evidence_source_type",
        ),
        sa.CheckConstraint(
            "verification_status IN ('project_backed', 'resume_claimed', 'self_reported')",
            name="ck_evidence_verification_status",
        ),
        sa.CheckConstraint("profile_version >= 1", name="ck_evidence_version_positive"),
        sa.ForeignKeyConstraint(
            ["profile_id"],
            ["candidate_profiles.id"],
        ),
        sa.PrimaryKeyConstraint("evidence_id"),
    )
    op.create_index(
        op.f("ix_candidate_evidence_profile_id"),
        "candidate_evidence",
        ["profile_id"],
        unique=False,
    )
    op.create_table(
        "job_embeddings",
        sa.Column("job_id", sa.String(), nullable=False),
        sa.Column("model_id", sa.String(), nullable=False),
        sa.Column("dimension", sa.Integer(), nullable=False),
        sa.Column("content_hash", sa.String(), nullable=False),
        sa.Column("embedding", Vector(dim=768), nullable=False),
        sa.CheckConstraint("dimension = 768", name="ck_job_embeddings_dimension"),
        sa.ForeignKeyConstraint(
            ["job_id"],
            ["jobs.job_id"],
        ),
        sa.PrimaryKeyConstraint("job_id"),
    )
    op.create_table(
        "job_metadata",
        sa.Column("job_id", sa.String(), nullable=False),
        sa.Column("captured_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("content_hash", sa.String(), nullable=False),
        sa.Column("source_status", sa.String(), nullable=False),
        sa.Column("dedup_key", sa.String(), nullable=False),
        sa.Column("is_duplicate", sa.Boolean(), nullable=False),
        sa.CheckConstraint(
            "source_status IN ('active', 'closed')", name="ck_job_metadata_status"
        ),
        sa.ForeignKeyConstraint(
            ["job_id"],
            ["jobs.job_id"],
        ),
        sa.PrimaryKeyConstraint("job_id"),
    )
    op.create_index(
        op.f("ix_job_metadata_dedup_key"), "job_metadata", ["dedup_key"], unique=False
    )
    op.create_table(
        "preferences",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("profile_id", sa.String(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column(
            "hard_constraints", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column(
            "soft_preferences", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("update_note", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("version >= 1", name="ck_preferences_version_positive"),
        sa.ForeignKeyConstraint(
            ["profile_id"],
            ["candidate_profiles.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_preferences_one_active_per_profile",
        "preferences",
        ["profile_id"],
        unique=True,
        postgresql_where=sa.text("is_active = true"),
    )
    op.create_index(
        op.f("ix_preferences_profile_id"), "preferences", ["profile_id"], unique=False
    )
    op.create_table(
        "search_runs",
        sa.Column("run_id", sa.String(), nullable=False),
        sa.Column("profile_id", sa.String(), nullable=False),
        sa.Column("profile_version", sa.Integer(), nullable=False),
        sa.Column("preference_version", sa.Integer(), nullable=False),
        sa.Column("query", sa.Text(), nullable=False),
        sa.Column("system_variant", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("shortlist", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column(
            "needs_review_list", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column(
            "rejected_counterfactuals",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column("latency_ms", sa.Float(), nullable=False),
        sa.Column("total_tokens", sa.Integer(), nullable=False),
        sa.Column("estimated_cost_usd", sa.Float(), nullable=False),
        sa.Column("used_mock_fallback", sa.Boolean(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "estimated_cost_usd >= 0 AND estimated_cost_usd < 'Infinity'::float8",
            name="ck_search_runs_cost",
        ),
        sa.CheckConstraint(
            "latency_ms >= 0 AND latency_ms < 'Infinity'::float8",
            name="ck_search_runs_latency",
        ),
        sa.CheckConstraint(
            "preference_version >= 1", name="ck_search_runs_preference_version"
        ),
        sa.CheckConstraint(
            "profile_version >= 1", name="ck_search_runs_profile_version"
        ),
        sa.CheckConstraint("total_tokens >= 0", name="ck_search_runs_tokens"),
        sa.ForeignKeyConstraint(
            ["profile_id"],
            ["candidate_profiles.id"],
        ),
        sa.PrimaryKeyConstraint("run_id"),
    )
    op.create_index(
        op.f("ix_search_runs_profile_id"), "search_runs", ["profile_id"], unique=False
    )
    op.create_table(
        "traces",
        sa.Column("trace_id", sa.String(), nullable=False),
        sa.Column("run_id", sa.String(), nullable=False),
        sa.Column("step_index", sa.Integer(), nullable=False),
        sa.Column("agent_name", sa.String(), nullable=False),
        sa.Column("tool_or_action", sa.String(), nullable=False),
        sa.Column("duration_ms", sa.Float(), nullable=False),
        sa.Column("outcome", sa.String(), nullable=False),
        sa.Column("tokens_used", sa.Integer(), nullable=False),
        sa.Column(
            "payload_summary", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.CheckConstraint(
            "duration_ms >= 0 AND duration_ms < 'Infinity'::float8",
            name="ck_traces_duration",
        ),
        sa.CheckConstraint("step_index >= 0", name="ck_traces_step_index"),
        sa.CheckConstraint("tokens_used >= 0", name="ck_traces_tokens"),
        sa.ForeignKeyConstraint(
            ["run_id"],
            ["search_runs.run_id"],
        ),
        sa.PrimaryKeyConstraint("trace_id"),
    )
    op.create_index(op.f("ix_traces_run_id"), "traces", ["run_id"], unique=False)


def downgrade():
    raise RuntimeError("Forward-only migration: restore a verified backup to roll back")
