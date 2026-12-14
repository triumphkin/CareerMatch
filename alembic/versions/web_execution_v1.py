"""Persist web quotas, extraction operations and worker readiness."""

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision = "web_execution_v1"
down_revision = "web_tasks_v1"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "web_quotas",
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("operation", sa.String(), nullable=False),
        sa.Column("scope", sa.String(), nullable=False),
        sa.Column("count", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("day", "operation", "scope"),
    )
    op.create_table(
        "web_extractions",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("session_id", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False),
        sa.Column("deadline_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("cancellation_requested", sa.Boolean(), nullable=False),
        sa.Column("error_code", sa.String(), nullable=True),
        sa.Column("profile_id", sa.String(), nullable=True),
        sa.Column(
            "usage",
            postgresql.JSONB(none_as_null=True, astext_type=sa.Text()),
            nullable=True,
        ),
        sa.ForeignKeyConstraint(["id"], ["web_mutations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["session_id"], ["web_sessions.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_web_one_extraction",
        "web_extractions",
        ["status"],
        unique=True,
        postgresql_where=sa.text("status = 'pending'"),
    )
    op.create_table(
        "web_worker_state",
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("worker_id", sa.String(), nullable=False),
        sa.Column("polled_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("paid_ready", sa.Boolean(), nullable=False),
        sa.Column("backend_pid", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("name"),
    )
    op.add_column("web_run_snapshots", sa.Column("usage_receipts", postgresql.JSONB()))
    op.add_column("web_run_snapshots", sa.Column("usage_complete", sa.Boolean()))


def downgrade():
    raise RuntimeError("Forward-only migration: restore a verified backup to roll back")
