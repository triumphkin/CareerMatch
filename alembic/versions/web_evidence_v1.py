"""Add profile extraction provenance and run-pinned evidence."""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "web_evidence_v1"
down_revision = "web_sessions_v1"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "web_profile_extractions",
        sa.Column("profile_id", sa.String(), primary_key=True),
        sa.Column("origin", sa.String(), nullable=False),
        sa.Column("operation_id", sa.String(), unique=True),
        sa.ForeignKeyConstraint(
            ["profile_id"], ["candidate_profiles.id"], ondelete="CASCADE"
        ),
        sa.CheckConstraint(
            "(origin = 'fictional_sample' AND operation_id IS NULL) OR "
            "(origin IN ('pasted_text', 'pdf_text', 'vision_transcription', 'unavailable') "
            "AND operation_id IS NOT NULL)",
            name="ck_web_profile_extraction_origin",
        ),
    )
    op.create_table(
        "web_run_snapshots",
        sa.Column("run_id", sa.String(), primary_key=True),
        sa.Column("task_id", sa.String(), nullable=False, unique=True),
        sa.Column("provenance", JSONB(), nullable=False),
        sa.Column("evidence", JSONB()),
        sa.Column("trace", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(["run_id"], ["search_runs.run_id"], ondelete="CASCADE"),
    )


def downgrade():
    raise RuntimeError("Forward-only migration: restore a verified backup to roll back")
