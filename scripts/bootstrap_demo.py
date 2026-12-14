"""Seeded one-command bootstrap script for CareerMatch demo readiness.

Initializes the database schema (with pgvector), ingests the 300-job synthetic benchmark snapshot,
seeds the demo candidate profile with self-reported skills and preferences, and prints readiness status.

Usage:
    uv run python scripts/bootstrap_demo.py
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
import textwrap
import time
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.db.models import (
    CandidateEvidenceORM,
    CandidateProfileORM,
    JobEmbeddingORM,
    JobMetadataORM,
    JobORM,
    PreferenceORM,
)
from app.db.session import SessionLocal, init_db
from app.schemas.contracts import HardConstraints, SoftPreferences, WorkMode
from app.services import profile_service
from app.services.ingestion import ingest_jobs_snapshot

DEFAULT_SNAPSHOT_PATH = ROOT_DIR / "data" / "fixtures" / "jobs_snapshot_300.json"

DEMO_STUDENT_NAME = "Jane Smith (Demo Student)"

DEMO_STUDENT_TEXT = textwrap.dedent("""\
    Jane Smith — Computer Science, 3rd Year, IIT Bengaluru (Expected graduation May 2027)

    Skills: Python (3 years), FastAPI, PostgreSQL, Docker, Git, REST API design.

    Projects:
    - Multi-agent AI job-matching pipeline using LangGraph and Gemini API.
      Implemented retrieval-augmented generation with deterministic constraint gates
      and evidence-provenance tracking across 300 synthetic job listings.
    - PostgreSQL + pgvector hybrid search service (lexical + semantic RRF ranking).

    Work Experience:
    - Software Engineering Intern, StartupXYZ (June–August 2026): built data
      ingestion pipelines; reduced query latency by 40%.

    Preferred: Remote roles or Bengaluru hybrid; student-eligible internships and
    new-grad roles. No completed-degree requirement. Max 1 YOE requirement.
""")

DEMO_HARD_CONSTRAINTS = {
    "allowed_work_modes": [WorkMode.REMOTE, WorkMode.HYBRID],
    "allowed_cities": ["Bengaluru"],
    "require_india_remote_if_remote": True,
    "require_student_eligible": True,
    "exclude_completed_degree_required": True,
    "max_required_yoe": 1.0,
    "excluded_keywords": [],
}

DEMO_SOFT_PREFERENCES = {
    "target_roles": ["Backend Engineer", "Software Engineer", "Python Developer"],
    "preferred_skills": ["Python", "FastAPI", "PostgreSQL"],
    "prefer_startup": True,
}


def seed_demo_profile(db: Session) -> CandidateProfileORM:
    """Idempotently seed the demo student profile and confirm initial preferences."""
    existing = db.scalars(
        select(CandidateProfileORM).where(CandidateProfileORM.name == DEMO_STUDENT_NAME)
    ).first()

    if existing is not None:
        return existing

    # Create unconfirmed profile with extracted résumé evidence
    profile = profile_service.create_profile(
        db,
        name=DEMO_STUDENT_NAME,
        raw_text=DEMO_STUDENT_TEXT,
    )

    # Add self-reported skill evidence (Multi-agent AI)
    profile_service.add_user_statement_evidence(
        db,
        profile_id=profile.id,
        skill="Multi-agent AI",
        statement="Built a multi-agent LangGraph orchestration pipeline with Gemini API.",
    )

    # Set initial preferences
    hard = HardConstraints.model_validate(DEMO_HARD_CONSTRAINTS)
    soft = SoftPreferences.model_validate(DEMO_SOFT_PREFERENCES)
    profile_service.update_preferences(
        db,
        profile_id=profile.id,
        hard=hard,
        soft=soft,
        reason="Initial demo student preferences (Bengaluru hybrid + remote)",
    )

    profile.is_confirmed = True
    db.flush()
    return profile


def _ingest_snapshot_paced(db: Session, snapshot_path: Path, *, batch_size: int = 25, quiet: bool = False) -> dict:
    """Pace corpus ingestion in batches with commit checkpoints and rate-limit backoff."""
    raw_data = json.loads(snapshot_path.read_text(encoding="utf-8"))
    if not isinstance(raw_data, list):
        raise TypeError("Snapshot must be a JSON list")

    total_items = len(raw_data)
    if total_items <= batch_size:
        report = ingest_jobs_snapshot(db, str(snapshot_path))
        db.commit()
        return report

    # Find which jobs already have embeddings in the database
    existing_embedded_ids = set(
        db.scalars(
            select(JobEmbeddingORM.job_id).where(
                JobEmbeddingORM.model_id == settings.EMBEDDING_MODEL_ID
            )
        ).all()
    )

    # Filter for jobs that still need ingestion or embedding
    remaining = [j for j in raw_data if j.get("job_id") not in existing_embedded_ids]

    if not quiet and remaining:
        print(f"Ingesting {len(remaining)} pending jobs out of {total_items} in paced batches of {batch_size}...")

    # Process pending jobs in chunks
    for i in range(0, len(remaining), batch_size):
        chunk = remaining[i : i + batch_size]
        chunk_num = (i // batch_size) + 1
        total_chunks = (len(remaining) + batch_size - 1) // batch_size

        if not quiet:
            print(f"  -> Batch {chunk_num}/{total_chunks} ({len(chunk)} jobs)...", end=" ", flush=True)

        for attempt in range(1, 4):
            try:
                with tempfile.NamedTemporaryFile(mode="w", suffix=".json") as f:
                    json.dump(chunk, f)
                    f.flush()
                    ingest_jobs_snapshot(db, f.name)
                    db.commit()
                if not quiet:
                    print("done.")
                break
            except Exception as exc:
                db.rollback()
                if "429" in str(exc) and attempt < 3:
                    wait_s = 15 * attempt
                    if not quiet:
                        print(f"rate limit encountered; pausing {wait_s}s (attempt {attempt}/3)...", end=" ", flush=True)
                    time.sleep(wait_s)
                else:
                    raise

        # Short pause between batches to respect RPM
        if i + batch_size < len(remaining):
            time.sleep(4)

    # Final pass on the full snapshot to establish global dedup keys and final report
    final_report = ingest_jobs_snapshot(db, str(snapshot_path))
    db.commit()
    return final_report


def bootstrap(
    session: Session | None = None,
    snapshot_path: str | Path | None = None,
    *,
    initialize_db: bool = True,
    quiet: bool = False,
) -> dict[str, Any]:
    """Execute complete bootstrap lifecycle and report readiness."""
    path = Path(snapshot_path or DEFAULT_SNAPSHOT_PATH)
    if not path.exists():
        raise FileNotFoundError(f"Snapshot fixture not found at {path}")

    # 1. Initialize DB schema and vector extension if requested
    if initialize_db:
        init_db()

    # 2. Ingest corpus snapshot & seed demo profile in a session
    owns_session = session is None
    db = SessionLocal() if owns_session else session

    try:
        # Ingest jobs with pacing
        ingest_report = _ingest_snapshot_paced(db, path, quiet=quiet)

        # Seed demo candidate profile
        profile = seed_demo_profile(db)
        db.flush()
        if owns_session:
            db.commit()

        # Gather readiness statistics
        total_jobs = db.scalar(select(func.count(JobORM.job_id))) or 0
        active_jobs = (
            db.scalar(
                select(func.count(JobMetadataORM.job_id)).where(
                    JobMetadataORM.source_status == "active",
                    JobMetadataORM.is_duplicate.is_(False),
                )
            )
            or 0
        )
        embedded_jobs = db.scalar(select(func.count(JobEmbeddingORM.job_id))) or 0
        evidence_count = (
            db.scalar(
                select(func.count(CandidateEvidenceORM.evidence_id)).where(
                    CandidateEvidenceORM.profile_id == profile.id
                )
            )
            or 0
        )
        pref_version = (
            db.scalar(
                select(PreferenceORM.version).where(
                    PreferenceORM.profile_id == profile.id,
                    PreferenceORM.is_active.is_(True),
                )
            )
            or 1
        )

        readiness = {
            "status": "ready",
            "database_url": settings.DATABASE_URL,
            "jobs_total": total_jobs,
            "jobs_active": active_jobs,
            "jobs_embedded": embedded_jobs,
            "profile_id": profile.id,
            "profile_name": profile.name,
            "profile_version": profile.profile_version,
            "preference_version": pref_version,
            "evidence_count": evidence_count,
            "is_confirmed": profile.is_confirmed,
            "ingest_report": ingest_report,
        }

        if not quiet:
            print("=" * 60)
            print(" CareerMatch Demo Bootstrap Status")
            print("=" * 60)
            print(" Database: Initialized (PostgreSQL + pgvector)")
            print(f" Total Jobs Ingested: {total_jobs}")
            print(f" Active / Non-duplicate: {active_jobs}")
            print(f" Embedded Jobs: {embedded_jobs}")
            print(f" Demo Profile: {profile.name} (ID: {profile.id})")
            print(f" Profile Confirmed: {profile.is_confirmed}")
            print(f" Active Preference Version: v{pref_version}")
            print(f" Candidate Evidence Records: {evidence_count}")
            print(" Readiness Status: READY")
            print("=" * 60)

        return readiness

    finally:
        if owns_session:
            db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Bootstrap CareerMatch demo database")
    parser.add_argument(
        "--snapshot",
        type=str,
        default=str(DEFAULT_SNAPSHOT_PATH),
        help="Path to jobs snapshot JSON fixture",
    )
    parser.add_argument(
        "--quiet",
        action="store_true",
        help="Suppress console output",
    )
    args = parser.parse_args()
    try:
        bootstrap(snapshot_path=args.snapshot, quiet=args.quiet)
    except (
        FileNotFoundError,
        ValueError,
        TypeError,
        SQLAlchemyError,
        OSError,
        RuntimeError,
    ) as exc:
        print(f"Bootstrap failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
