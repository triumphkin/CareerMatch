"""Frozen web_sessions_v1 schema; never import evolving application metadata."""

import sqlalchemy as sa

from alembic import op

revision = "web_sessions_v1"
down_revision = "core_baseline"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "web_sessions",
        sa.Column("id", sa.String(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deletion_requested_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deletion_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deletion_token_hash", sa.String(length=64), nullable=True),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("work_drained", sa.Boolean(), nullable=False),
        sa.CheckConstraint(
            "deleted_at IS NULL OR (revoked_at IS NOT NULL AND work_drained = true)",
            name="ck_web_session_deleted",
        ),
        sa.CheckConstraint("expires_at > created_at", name="ck_web_session_expiry"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("deletion_token_hash"),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index(
        op.f("ix_web_sessions_expires_at"), "web_sessions", ["expires_at"], unique=False
    )
    op.create_table(
        "web_profile_ownership",
        sa.Column("profile_id", sa.String(), nullable=False),
        sa.Column("session_id", sa.String(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["profile_id"],
            ["candidate_profiles.id"],
        ),
        sa.ForeignKeyConstraint(
            ["session_id"],
            ["web_sessions.id"],
        ),
        sa.PrimaryKeyConstraint("profile_id"),
    )
    op.create_index(
        op.f("ix_web_profile_ownership_session_id"),
        "web_profile_ownership",
        ["session_id"],
        unique=False,
    )


def downgrade():
    raise RuntimeError("Forward-only migration: restore a verified backup to roll back")
