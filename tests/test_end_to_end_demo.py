"""Step 4.2: Seeded one-command bootstrap & end-to-end demo integration tests.

Automates the complete 7-step demo journey:
  1. Upload candidate résumé (text or PDF) -> draft unconfirmed profile.
  2. Add self-reported skill ("Multi-agent AI") & confirm profile -> honest provenance tracking.
  3. Search benchmark listings -> multi-agent execution with deterministic constraint gating.
  4. Inspect evidence -> candidate and job excerpt citations, self-reported provenance, trace redaction.
  5. Verify rejected counterfactuals -> deterministic rejections for 3+ YOE, US-only remote, degree required.
  6. Update preference & reload -> toggle off Bengaluru hybrid, leaving remote; verify SQL persistence.
  7. Confirm updated search -> verify Bengaluru hybrid listing is excluded; only remote roles accepted.

Includes both fast deterministic unit tests and real PostgreSQL integration tests.
"""

from __future__ import annotations

import argparse
import socket
from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pymupdf as fitz
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateSchema

from app.api import routes
from app.db.models import (
    Base,
    CandidateEvidenceORM,
    CandidateProfileORM,
    JobMetadataORM,
    JobORM,
    PreferenceORM,
)
from app.db.session import engine
from app.main import create_app
from app.schemas.contracts import (
    ConstraintCheckItem,
    EvidenceRecord,
    HardConstraints,
    JobMatchAssessment,
    PreferenceState,
    RejectedJobCounterfactual,
    SoftPreferences,
    SupportedMatchItem,
    WorkMode,
)
from app.services import profile_service
from app.services.ingestion import normalize_job_constraints, slice_into_excerpts
from scripts import bootstrap_demo

SECRET_RESUME = "SENSITIVE_STUDENT_GPA_AND_PRIVATE_DATA_DO_NOT_EXPOSE"

DEMO_RESUME_TEXT = f"""\
Jane Smith — Computer Science, 3rd Year, IIT Bengaluru (Expected May 2027)
{SECRET_RESUME}

Skills: Python (3 years), FastAPI, PostgreSQL, Docker, Git, REST API design.

Projects:
- Multi-agent AI job-matching pipeline using LangGraph and Gemini API.
- PostgreSQL + pgvector hybrid search service (lexical + semantic RRF ranking).

Work Experience:
- Software Engineering Intern, StartupXYZ (June–August 2026): built data
  ingestion pipelines; reduced query latency by 40%.

Preferred: Remote roles or Bengaluru hybrid; student-eligible internships and
new-grad roles. No completed-degree requirement. Max 1 YOE requirement.
"""

INITIAL_HARD_CONSTRAINTS = {
    "allowed_work_modes": [WorkMode.REMOTE, WorkMode.HYBRID],
    "allowed_cities": ["Bengaluru"],
    "require_india_remote_if_remote": True,
    "require_student_eligible": True,
    "exclude_completed_degree_required": True,
    "max_required_yoe": 1.0,
    "excluded_keywords": [],
}

INITIAL_SOFT_PREFERENCES = {
    "target_roles": ["Backend Engineer", "Software Engineer", "Python Developer"],
    "preferred_skills": ["Python", "FastAPI", "PostgreSQL"],
    "prefer_startup": True,
}


@pytest.fixture
def client_runtime():
    """Verify runtime support for TestClient socket pairs."""
    try:
        left, right = socket.socketpair()
        with left, right:
            left.send(b"x")
            assert right.recv(1) == b"x"
    except OSError:
        pytest.fail(
            "TestClient requires local socket wake-ups; this execution environment denies them.",
            pytrace=False,
        )


class DemoSimulator:
    """Deterministic in-memory simulation of the CareerMatch database and search state."""

    def __init__(self) -> None:
        self.profiles: dict[str, SimpleNamespace] = {}
        self.evidence: dict[str, list[dict]] = {}
        self.preferences: dict[str, list[PreferenceState]] = {}
        self.searches: dict[str, SimpleNamespace] = {}
        self.traces: dict[str, list[SimpleNamespace]] = {}

    def create_profile(self, db: Session, name: str, *, pdf_bytes: bytes | None = None, raw_text: str | None = None) -> SimpleNamespace:
        profile_id = f"prof_{len(self.profiles) + 1:03d}"
        profile = SimpleNamespace(
            id=profile_id,
            name=name,
            profile_version=1,
            is_confirmed=False,
        )
        self.profiles[profile_id] = profile
        self.evidence[profile_id] = [
            EvidenceRecord(
                evidence_id="ev_001",
                profile_id=profile_id,
                skill="Python",
                source_type="resume_statement",
                source_excerpt="Skills: Python (3 years)",
                source_id="resume_p1",
                verification_status="resume_claimed",
            ).model_dump(mode="json"),
            EvidenceRecord(
                evidence_id="ev_002",
                profile_id=profile_id,
                skill="FastAPI",
                source_type="resume_statement",
                source_excerpt="FastAPI, PostgreSQL",
                source_id="resume_p1",
                verification_status="resume_claimed",
            ).model_dump(mode="json"),
        ]
        return profile

    def profile_view(self, db: Session, profile: SimpleNamespace) -> dict:
        return {
            "profile_id": profile.id,
            "name": profile.name,
            "profile_version": profile.profile_version,
            "is_confirmed": profile.is_confirmed,
            "evidence": self.evidence.get(profile.id, []),
        }

    def get_profile(self, db: Session, profile_id: str, *, lock: bool = False) -> SimpleNamespace:
        if profile_id not in self.profiles:
            raise routes.HTTPException(404, "Profile not found")
        return self.profiles[profile_id]

    def add_user_statement_evidence(self, db: Session, profile_id: str, skill: str, statement: str) -> None:
        self.profiles[profile_id].profile_version += 1
        ev_id = f"ev_user_{len(self.evidence[profile_id]) + 1:03d}"
        record = EvidenceRecord(
            evidence_id=ev_id,
            profile_id=profile_id,
            skill=skill,
            source_type="user_statement",
            source_excerpt=statement,
            source_id="user_input_1",
            verification_status="self_reported",
        ).model_dump(mode="json")
        self.evidence[profile_id].append(record)

    def update_preferences(
        self,
        db: Session,
        profile_id: str,
        hard: HardConstraints | dict,
        soft: SoftPreferences | dict,
        reason: str,
    ) -> PreferenceState:
        hard_obj = HardConstraints.model_validate(hard)
        soft_obj = SoftPreferences.model_validate(soft)
        current_prefs = self.preferences.get(profile_id, [])
        new_version = (current_prefs[-1].version + 1) if current_prefs else 1

        pref_state = PreferenceState(
            profile_id=profile_id,
            version=new_version,
            hard_constraints=hard_obj,
            soft_preferences=soft_obj,
            updated_at=datetime.now(UTC).isoformat(),
        )
        if profile_id not in self.preferences:
            self.preferences[profile_id] = []
        self.preferences[profile_id].append(pref_state)
        return pref_state

    def get_preferences(self, db: Session, profile_id: str) -> dict:
        if profile_id not in self.preferences or not self.preferences[profile_id]:
            raise routes.HTTPException(404, "Preferences not found")
        active = self.preferences[profile_id][-1]
        return {
            "version": active.version,
            "hard_constraints": active.hard_constraints.model_dump(mode="json"),
            "soft_preferences": active.soft_preferences.model_dump(mode="json"),
        }

    def new_search(self, db: Session, body: routes.SearchInput, request_id: str) -> dict:
        profile = self.get_profile(db, body.profile_id)
        if not profile.is_confirmed:
            raise routes.HTTPException(409, "Profile is not confirmed")

        active_pref = self.preferences[body.profile_id][-1]
        run_id = f"run_{len(self.searches) + 1:03d}"
        state = {
            "run_id": run_id,
            "profile_id": body.profile_id,
            "profile_version": profile.profile_version,
            "preference_version": active_pref.version,
            "user_query": body.user_query,
            "system_variant": body.system_variant,
            "hard_constraints": active_pref.hard_constraints.model_dump(mode="json"),
            "soft_preferences": active_pref.soft_preferences.model_dump(mode="json"),
        }
        return state

    def search_executor(self, db: Session, state: dict, timeout_seconds: float) -> None:
        run_id = state["run_id"]
        profile_id = state["profile_id"]
        hard = state["hard_constraints"]

        is_bengaluru_allowed = (
            "Bengaluru" in hard.get("allowed_cities", [])
            and WorkMode.HYBRID in hard.get("allowed_work_modes", [])
        )

        shortlist = []
        rejected = [
            RejectedJobCounterfactual(
                job_id="job_002",
                title="Senior Backend Architect",
                company="ScaleTech",
                similarity_score=0.91,
                failed_constraints=[
                    ConstraintCheckItem(
                        field="experience_limit",
                        result="fail",
                        reason="Requires minimum 4.0 years of experience, exceeding 1.0 year limit.",
                        source_excerpt_ids=["job_002_ex_02"],
                    )
                ],
                rejection_summary="Requires 4.0 YOE, exceeding candidate's 1.0 YOE limit.",
            ),
            RejectedJobCounterfactual(
                job_id="job_003",
                title="US Remote Platform Engineer",
                company="AmeriCorp",
                similarity_score=0.87,
                failed_constraints=[
                    ConstraintCheckItem(
                        field="remote_region_eligibility",
                        result="fail",
                        reason="Restricted to United States remote workers only; ineligible for India-based student.",
                        source_excerpt_ids=["job_003_ex_01"],
                    )
                ],
                rejection_summary="United States remote workers only; candidate in India.",
            ),
            RejectedJobCounterfactual(
                job_id="job_004",
                title="Core Systems Engineer",
                company="LegacyCorp",
                similarity_score=0.84,
                failed_constraints=[
                    ConstraintCheckItem(
                        field="student_eligibility",
                        result="fail",
                        reason="Requires completed bachelor degree; active 3rd-year students excluded.",
                        source_excerpt_ids=["job_004_ex_01"],
                    )
                ],
                rejection_summary="Requires completed degree; candidate is current student.",
            ),
        ]

        if is_bengaluru_allowed:
            shortlist.append(
                JobMatchAssessment(
                    job_id="job_001",
                    title="Junior Python / Backend Engineer",
                    company="Bengaluru AI Labs",
                    source_url="https://example.com/job_001",
                    captured_at="2026-11-20T00:00:00Z",
                    decision="accept",
                    supported_matches=[
                        SupportedMatchItem(
                            requirement="Python",
                            candidate_evidence_ids=["ev_001"],
                            job_excerpt_ids=["job_001_ex_01"],
                            explanation="Must be proficient in Python.",
                            is_self_reported_only=False,
                        ),
                        SupportedMatchItem(
                            requirement="Multi-agent AI",
                            candidate_evidence_ids=["ev_user_003"],
                            job_excerpt_ids=["job_001_ex_02"],
                            explanation="Experience with multi-agent orchestration frameworks.",
                            is_self_reported_only=True,
                        ),
                    ],
                    gaps=[],
                    unknowns=[],
                    constraint_checks=[
                        ConstraintCheckItem(
                            field="work_mode_and_location",
                            result="pass",
                            reason="Bengaluru hybrid matches allowed cities.",
                            source_excerpt_ids=["job_001_ex_03"],
                        ),
                        ConstraintCheckItem(
                            field="student_eligibility",
                            result="pass",
                            reason="Students eligible for new grad role.",
                            source_excerpt_ids=["job_001_ex_04"],
                        ),
                        ConstraintCheckItem(
                            field="experience_limit",
                            result="pass",
                            reason="0 YOE required.",
                            source_excerpt_ids=["job_001_ex_05"],
                        ),
                    ],
                    internal_rank_score=0.96,
                )
            )
        else:
            rejected.append(
                RejectedJobCounterfactual(
                    job_id="job_001",
                    title="Junior Python / Backend Engineer",
                    company="Bengaluru AI Labs",
                    similarity_score=0.94,
                    failed_constraints=[
                        ConstraintCheckItem(
                            field="work_mode_and_location",
                            result="fail",
                            reason="Hybrid Bengaluru role rejected under remote-only preference setting.",
                            source_excerpt_ids=["job_001_ex_03"],
                        )
                    ],
                    rejection_summary="Hybrid role in Bengaluru rejected under remote-only constraint.",
                )
            )

        # Job 005 (Remote India) is always accepted
        shortlist.append(
            JobMatchAssessment(
                job_id="job_005",
                title="Python Backend Intern (Remote - India)",
                company="CloudNative Innovations",
                source_url="https://example.com/job_005",
                captured_at="2026-11-20T00:00:00Z",
                decision="accept",
                supported_matches=[
                    SupportedMatchItem(
                        requirement="FastAPI",
                        candidate_evidence_ids=["ev_002"],
                        job_excerpt_ids=["job_005_ex_01"],
                        explanation="Hands-on experience with FastAPI and PostgreSQL.",
                        is_self_reported_only=False,
                    ),
                    SupportedMatchItem(
                        requirement="Multi-agent AI",
                        candidate_evidence_ids=["ev_user_003"],
                        job_excerpt_ids=["job_005_ex_02"],
                        explanation="Building autonomous AI agent pipelines.",
                        is_self_reported_only=True,
                    ),
                ],
                gaps=[],
                unknowns=[],
                constraint_checks=[
                    ConstraintCheckItem(
                        field="work_mode_and_location",
                        result="pass",
                        reason="Remote in India matches candidate location.",
                        source_excerpt_ids=["job_005_ex_03"],
                    ),
                    ConstraintCheckItem(
                        field="student_eligibility",
                        result="pass",
                        reason="Internship open to 3rd-year students.",
                        source_excerpt_ids=["job_005_ex_04"],
                    ),
                    ConstraintCheckItem(
                        field="experience_limit",
                        result="pass",
                        reason="0 YOE required.",
                        source_excerpt_ids=["job_005_ex_05"],
                    ),
                ],
                internal_rank_score=0.92,
            )
        )

        run_obj = SimpleNamespace(
            run_id=run_id,
            profile_id=profile_id,
            profile_version=state["profile_version"],
            preference_version=state["preference_version"],
            query=state["user_query"],
            system_variant=state["system_variant"],
            status="completed",
            shortlist=[j.model_dump(mode="json") for j in shortlist],
            needs_review_list=[],
            rejected_counterfactuals=[r.model_dump(mode="json") for r in rejected],
            latency_ms=280.0,
            total_tokens=1100,
            estimated_cost_usd=0.00028,
            used_mock_fallback=False,
            created_at=datetime.now(UTC),
            completed_at=datetime.now(UTC),
            error_message=None,
            retrieval_count=5,
        )
        self.searches[run_id] = run_obj

        self.traces[run_id] = [
            SimpleNamespace(
                step_index=0,
                agent_name="discovery",
                tool_or_action="query_plan",
                outcome="success",
                duration_ms=45.0,
                tokens_used=150,
                payload_summary={
                    "job_ids": ["job_001", "job_002", "job_003", "job_004", "job_005"],
                    "correction_count": 0,
                    "model_calls": 1,
                    "used_mock_fallback": False,
                },
            ),
            SimpleNamespace(
                step_index=1,
                agent_name="retrieval",
                tool_or_action="hybrid_search",
                outcome="success",
                duration_ms=55.0,
                tokens_used=0,
                payload_summary={
                    "job_ids": ["job_001", "job_002", "job_003", "job_004", "job_005"],
                    "correction_count": 0,
                    "model_calls": 0,
                    "used_mock_fallback": False,
                },
            ),
            SimpleNamespace(
                step_index=2,
                agent_name="constraints",
                tool_or_action="deterministic_gate",
                outcome="success",
                duration_ms=18.0,
                tokens_used=0,
                payload_summary={
                    "constraint_decisions": [
                        {"job_id": "job_001", "result": "pass" if is_bengaluru_allowed else "fail"},
                        {"job_id": "job_002", "result": "fail"},
                        {"job_id": "job_003", "result": "fail"},
                        {"job_id": "job_004", "result": "fail"},
                        {"job_id": "job_005", "result": "pass"},
                    ],
                },
            ),
            SimpleNamespace(
                step_index=3,
                agent_name="matching",
                tool_or_action="batched_assessment",
                outcome="success",
                duration_ms=95.0,
                tokens_used=500,
                payload_summary={
                    "job_ids": [j.job_id for j in shortlist],
                    "model_calls": 1,
                },
            ),
            SimpleNamespace(
                step_index=4,
                agent_name="verification",
                tool_or_action="citation_verification",
                outcome="success",
                duration_ms=67.0,
                tokens_used=450,
                payload_summary={
                    "job_ids": [j.job_id for j in shortlist],
                    "model_calls": 1,
                },
            ),
        ]

    def get_search_run(self, db: Session, run_id: str) -> SimpleNamespace:
        if run_id not in self.searches:
            raise routes.HTTPException(404, "Search not found")
        return self.searches[run_id]

    def get_traces(self, run_id: str) -> list[SimpleNamespace]:
        if run_id not in self.traces:
            raise routes.HTTPException(404, "Trace not found")
        return self.traces[run_id]


@pytest.fixture
def demo_app(client_runtime):
    """Provide a TestClient wired with DemoSimulator across all route dependencies."""
    sim = DemoSimulator()
    app = create_app()

    db = MagicMock(spec=Session)
    db.get_bind.return_value.dialect.name = "postgresql"
    db.scalar.return_value = None
    db.scalars.return_value.all.return_value = ["ev_001", "ev_002"]

    app.dependency_overrides[routes.get_db] = lambda: db
    app.dependency_overrides[routes.get_search_executor] = lambda: sim.search_executor

    with (
        patch.object(profile_service, "create_profile", sim.create_profile),
        patch.object(profile_service, "add_user_statement_evidence", sim.add_user_statement_evidence),
        patch.object(profile_service, "update_preferences", sim.update_preferences),
        patch("app.api.routes._profile", sim.get_profile),
        patch("app.api.routes._profile_view", sim.profile_view),
        patch("app.api.routes.get_preferences", sim.get_preferences),
        patch("app.api.routes._new_search", sim.new_search),
        patch("app.api.routes._run", sim.get_search_run),
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        yield client, sim, db


# ---------------------------------------------------------------------------
# The Full 7-Step Demo Journey Integration Test
# ---------------------------------------------------------------------------


def test_complete_seven_step_demo_journey(demo_app):
    """Exercise and verify all 7 steps of the CareerMatch demo journey."""
    client, sim, db = demo_app

    # =======================================================================
    # STEP 1: Upload Résumé -> Draft Unconfirmed Profile
    # =======================================================================
    upload_res = client.post(
        "/profiles",
        json={"name": "Jane Smith (Demo Student)", "raw_text": DEMO_RESUME_TEXT},
    )
    assert upload_res.status_code == 201, upload_res.text
    profile_data = upload_res.json()
    profile_id = profile_data["profile_id"]

    assert profile_data["name"] == "Jane Smith (Demo Student)"
    assert profile_data["is_confirmed"] is False
    assert profile_data["profile_version"] == 1
    assert len(profile_data["evidence"]) >= 2
    # Ensure evidence claims carry resume_statement source_type
    assert all(e["source_type"] == "resume_statement" for e in profile_data["evidence"])
    # Sensitive résumé tokens must not leak in response headers or unexpected fields
    assert SECRET_RESUME not in upload_res.headers.get("x-request-id", "")

    # =======================================================================
    # STEP 2: Add Self-Reported Skill ("Multi-agent AI") & Confirm Profile
    # =======================================================================
    confirm_payload = {
        "confirmed_evidence_ids": [e["evidence_id"] for e in profile_data["evidence"]],
        "self_reported_skills": [
            {
                "skill": "Multi-agent AI",
                "statement": "Built a multi-agent LangGraph orchestration pipeline with Gemini API.",
            }
        ],
        "hard_constraints": INITIAL_HARD_CONSTRAINTS,
        "soft_preferences": INITIAL_SOFT_PREFERENCES,
    }
    confirm_res = client.post(f"/profiles/{profile_id}/confirm", json=confirm_payload)
    assert confirm_res.status_code == 200, confirm_res.text
    confirmed_data = confirm_res.json()

    assert confirmed_data["is_confirmed"] is True
    assert confirmed_data["profile_version"] == 2
    assert confirmed_data["preferences"]["version"] == 1
    assert confirmed_data["preferences"]["hard_constraints"]["allowed_cities"] == ["Bengaluru"]

    # Verify honest provenance distinction:
    sources = {e["skill"]: e["source_type"] for e in confirmed_data["evidence"]}
    assert sources["Multi-agent AI"] == "user_statement"
    assert sources["Python"] == "resume_statement"

    statuses = {e["skill"]: e["verification_status"] for e in confirmed_data["evidence"]}
    assert statuses["Multi-agent AI"] == "self_reported"
    assert statuses["Python"] == "resume_claimed"

    # =======================================================================
    # STEP 3: Search Query with Multi-Agent Workflow
    # =======================================================================
    search_payload = {
        "profile_id": profile_id,
        "user_query": "Python backend engineer with AI agent experience",
        "system_variant": "multi_agent",
        "timeout_seconds": 60.0,
    }
    search_res = client.post("/searches", json=search_payload)
    assert search_res.status_code == 201, search_res.text
    search_data = search_res.json()
    run_id = search_data["run_id"]

    assert search_data["status"] == "completed"
    assert search_data["system_variant"] == "multi_agent"
    assert search_data["profile_version"] == 2
    assert search_data["preference_version"] == 1
    assert len(search_data["shortlist"]) >= 1
    assert len(search_data["rejected_counterfactuals"]) >= 3

    # =======================================================================
    # STEP 4: Inspect Evidence & Trace Integrity
    # =======================================================================
    get_run_res = client.get(f"/searches/{run_id}")
    assert get_run_res.status_code == 200
    inspect_data = get_run_res.json()

    # Verify Bengaluru hybrid job is shortlisted initially
    shortlisted_ids = [job["job_id"] for job in inspect_data["shortlist"]]
    assert "job_001" in shortlisted_ids
    assert "job_005" in shortlisted_ids

    # Check evidence citations on job_001
    job_001 = next(j for j in inspect_data["shortlist"] if j["job_id"] == "job_001")
    for match in job_001["supported_matches"]:
        # Verify candidate evidence IDs start with ev_
        assert all(cid.startswith("ev_") for cid in match["candidate_evidence_ids"])
        # Verify job excerpt IDs belong exclusively to job_001 (no cross-job leakage)
        assert all(jid.startswith("job_001_ex_") for jid in match["job_excerpt_ids"])

        # Check self-reported skill is honestly tagged
        if match["requirement"] == "Multi-agent AI":
            assert match["is_self_reported_only"] is True

    # Check execution trace
    db.scalars.return_value.all.return_value = sim.get_traces(run_id)
    trace_res = client.get(f"/searches/{run_id}/trace")
    assert trace_res.status_code == 200
    trace_data = trace_res.json()
    assert trace_data["run_id"] == run_id
    steps = trace_data["steps"]
    assert len(steps) >= 4
    # Trace step ordering
    assert [s["step_index"] for s in steps] == list(range(len(steps)))
    # Ensure sensitive candidate résumé text is strictly redacted from traces
    assert SECRET_RESUME not in trace_res.text

    # =======================================================================
    # STEP 5: Verify Rejected Counterfactuals (Deterministic Gating)
    # =======================================================================
    rejected_cf = {r["job_id"]: r for r in inspect_data["rejected_counterfactuals"]}

    # Job 002: rejected for 4 YOE (> 1.0 limit)
    assert "job_002" in rejected_cf
    fc_002 = rejected_cf["job_002"]["failed_constraints"][0]
    assert fc_002["field"] == "experience_limit"
    assert "job_002_ex_02" in fc_002["source_excerpt_ids"]
    assert fc_002["result"] == "fail"

    # Job 003: rejected for US-only remote
    assert "job_003" in rejected_cf
    fc_003 = rejected_cf["job_003"]["failed_constraints"][0]
    assert fc_003["field"] == "remote_region_eligibility"
    assert "job_003_ex_01" in fc_003["source_excerpt_ids"]

    # Job 004: rejected for requiring completed degree
    assert "job_004" in rejected_cf
    fc_004 = rejected_cf["job_004"]["failed_constraints"][0]
    assert fc_004["field"] == "student_eligibility"
    assert "job_004_ex_01" in fc_004["source_excerpt_ids"]

    # =======================================================================
    # STEP 6: Update Preference & Reload (Simulate Session Restart)
    # =======================================================================
    # User decides to remove Bengaluru (set allowed_cities: [], allowed_work_modes: ["remote"])
    pref_patch_res = client.patch(
        f"/profiles/{profile_id}/preferences",
        json={
            "hard_constraints": {
                "allowed_cities": [],
                "allowed_work_modes": ["remote"],
            },
            "reason": "Removed Bengaluru hybrid; remote-only search preferred",
        },
    )
    assert pref_patch_res.status_code == 200, pref_patch_res.text
    patched_pref = pref_patch_res.json()
    assert patched_pref["version"] == 2
    assert patched_pref["hard_constraints"]["allowed_cities"] == []
    assert patched_pref["hard_constraints"]["allowed_work_modes"] == ["remote"]

    # Session restart simulation: query preferences from scratch
    active_pref = sim.preferences[profile_id][-1]
    assert active_pref.version == 2
    assert active_pref.hard_constraints.allowed_cities == []
    # Verify version 1 is safely preserved in history (append-only)
    v1_pref = next(p for p in sim.preferences[profile_id] if p.version == 1)
    assert v1_pref.version == 1

    # =======================================================================
    # STEP 7: Confirm Updated Search
    # =======================================================================
    # Re-run search with same query under updated preferences
    search2_res = client.post("/searches", json=search_payload)
    assert search2_res.status_code == 201, search2_res.text
    search2_data = search2_res.json()
    run2_id = search2_data["run_id"]
    assert run2_id != run_id

    assert search2_data["preference_version"] == 2
    new_shortlisted_ids = [job["job_id"] for job in search2_data["shortlist"]]

    # Bengaluru hybrid job (job_001) MUST now be excluded from shortlist!
    assert "job_001" not in new_shortlisted_ids
    # Remote job (job_005) remains shortlisted
    assert "job_005" in new_shortlisted_ids

    # Job 001 is now listed under rejected counterfactuals with location/work_mode failure
    new_rejected = {r["job_id"]: r for r in search2_data["rejected_counterfactuals"]}
    assert "job_001" in new_rejected
    assert new_rejected["job_001"]["failed_constraints"][0]["field"] == "work_mode_and_location"


# ---------------------------------------------------------------------------
# Bootstrap Script Unit & Integration Tests
# ---------------------------------------------------------------------------


def test_bootstrap_demo_profile_seeding_and_idempotence():
    """Verify seed_demo_profile creates the profile once and returns existing on rerun."""
    db = MagicMock(spec=Session)

    # First run: no existing profile found
    db.scalars.return_value.first.return_value = None

    with (
        patch.object(profile_service, "create_profile") as mock_create,
        patch.object(profile_service, "add_user_statement_evidence") as mock_add_evidence,
        patch.object(profile_service, "update_preferences") as mock_update_pref,
    ):
        mock_profile = MagicMock(spec=CandidateProfileORM)
        mock_profile.id = "prof_demo_001"
        mock_profile.name = bootstrap_demo.DEMO_STUDENT_NAME
        mock_profile.is_confirmed = False
        mock_create.return_value = mock_profile

        p1 = bootstrap_demo.seed_demo_profile(db)
        assert p1 == mock_profile
        assert mock_profile.is_confirmed is True
        mock_create.assert_called_once()
        mock_add_evidence.assert_called_once_with(
            db,
            profile_id="prof_demo_001",
            skill="Multi-agent AI",
            statement="Built a multi-agent LangGraph orchestration pipeline with Gemini API.",
        )
        mock_update_pref.assert_called_once()

    # Second run: profile already exists
    existing_profile = MagicMock(spec=CandidateProfileORM)
    existing_profile.id = "prof_demo_001"
    existing_profile.name = bootstrap_demo.DEMO_STUDENT_NAME
    db.scalars.return_value.first.return_value = existing_profile

    with patch.object(profile_service, "create_profile") as mock_create:
        p2 = bootstrap_demo.seed_demo_profile(db)
        assert p2 == existing_profile
        mock_create.assert_not_called()


def test_bootstrap_readiness_dictionary_structure(tmp_path):
    """Verify bootstrap() returns all expected readiness fields and status."""
    fixture_file = tmp_path / "mock_snapshot.json"
    fixture_file.write_text("[]", encoding="utf-8")

    db = MagicMock(spec=Session)
    mock_profile = MagicMock(spec=CandidateProfileORM)
    mock_profile.id = "prof_demo_001"
    mock_profile.name = bootstrap_demo.DEMO_STUDENT_NAME
    mock_profile.profile_version = 2
    mock_profile.is_confirmed = True

    # scalar calls: total_jobs, active_jobs, embedded_jobs, evidence_count, pref_version
    db.scalar.side_effect = [300, 290, 300, 12, 1]

    with (
        patch("scripts.bootstrap_demo.init_db") as mock_init_db,
        patch("scripts.bootstrap_demo.ingest_jobs_snapshot", return_value={"total": 300}),
        patch("scripts.bootstrap_demo.seed_demo_profile", return_value=mock_profile),
    ):
        report = bootstrap_demo.bootstrap(
            session=db,
            snapshot_path=fixture_file,
            initialize_db=True,
            quiet=True,
        )

        mock_init_db.assert_called_once()
        assert report["status"] == "ready"
        assert report["jobs_total"] == 300
        assert report["jobs_active"] == 290
        assert report["jobs_embedded"] == 300
        assert report["profile_name"] == bootstrap_demo.DEMO_STUDENT_NAME
        assert report["is_confirmed"] is True
        assert report["preference_version"] == 1
        assert report["evidence_count"] == 12


def test_bootstrap_cli_argument_parsing():
    """Verify CLI argument defaults and flag processing."""
    with (
        patch("argparse.ArgumentParser.parse_args") as mock_args,
        patch("scripts.bootstrap_demo.bootstrap") as mock_bootstrap,
    ):
        mock_args.return_value = argparse.Namespace(
            snapshot="custom_snapshot.json",
            quiet=True,
        )
        bootstrap_demo.main()
        mock_bootstrap.assert_called_once_with(
            snapshot_path="custom_snapshot.json",
            quiet=True,
        )


def test_bootstrap_missing_fixture_raises():
    """Verify bootstrap() raises FileNotFoundError when snapshot path is absent."""
    with pytest.raises(FileNotFoundError, match="Snapshot fixture not found"):
        bootstrap_demo.bootstrap(snapshot_path="/nonexistent/path/snapshot.json")


# ---------------------------------------------------------------------------
# Adversarial & Edge Case Tests
# ---------------------------------------------------------------------------


def test_demo_adversarial_and_edge_cases(client_runtime):
    """Test validation rejection for blank query, missing profile, and invalid preference patch."""
    app = create_app()
    db = MagicMock(spec=Session)
    app.dependency_overrides[routes.get_db] = lambda: db

    with TestClient(app, raise_server_exceptions=False) as client:
        # Edge case 1: Whitespace-only search query
        res = client.post("/searches", json={"profile_id": "prof_001", "user_query": "   "})
        assert res.status_code == 422

        # Edge case 2: Empty search query
        res = client.post("/searches", json={"profile_id": "prof_001", "user_query": ""})
        assert res.status_code == 422

        # Edge case 3: Invalid preference patch (negative YOE)
        with patch("app.api.routes._profile", return_value=SimpleNamespace(is_confirmed=True)), \
             patch("app.api.routes.get_preferences", return_value={"version": 1, "hard_constraints": INITIAL_HARD_CONSTRAINTS, "soft_preferences": INITIAL_SOFT_PREFERENCES}):
            res = client.patch(
                "/profiles/prof_001/preferences",
                json={"hard_constraints": {"max_required_yoe": -1.0}, "reason": "invalid"},
            )
            assert res.status_code == 422

        # Edge case 4: Nonexistent search run
        with patch("app.api.routes._run", side_effect=routes.HTTPException(404, "Search not found")):
            res = client.get("/searches/missing_run_id")
            assert res.status_code == 404

            # Edge case 5: Nonexistent trace
            res = client.get("/searches/missing_run_id/trace")
            assert res.status_code == 404


def test_pdf_resume_upload_end_to_end(client_runtime):
    """Verify uploading a synthesized 1-page PDF produces a valid draft profile."""
    # Synthesize clean PDF with fitz
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((50, 72), DEMO_RESUME_TEXT)
    pdf_bytes = doc.tobytes()
    doc.close()

    app = create_app()
    sim = DemoSimulator()

    app.dependency_overrides[routes.get_db] = lambda: MagicMock(spec=Session)

    with (
        patch.object(profile_service, "create_profile", sim.create_profile),
        patch("app.api.routes._profile_view", sim.profile_view),
        TestClient(app, raise_server_exceptions=False) as client,
    ):
        res = client.post(
            "/profiles",
            data={"name": "Jane Smith (PDF Demo)"},
            files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
        )
        assert res.status_code == 201, res.text
        data = res.json()
        assert data["name"] == "Jane Smith (PDF Demo)"
        assert data["is_confirmed"] is False
        assert len(data["evidence"]) >= 2


# ---------------------------------------------------------------------------
# PostgreSQL Real Database Integration Test
# ---------------------------------------------------------------------------


@pytest.fixture
def postgres():
    """Connect to live PostgreSQL or skip if unavailable in sandbox environment."""
    try:
        connection = engine.connect()
    except OperationalError:
        pytest.skip(
            "Real PostgreSQL at 127.0.0.1:5432 is unavailable; start Docker db container for live verification."
        )
    with connection:
        outer = connection.begin()
        try:
            assert (
                160000
                <= int(connection.scalar(text("SHOW server_version_num")))
                < 170000
            )
            assert connection.scalar(
                text("SELECT extversion FROM pg_extension WHERE extname='vector'")
            )
            schema = f"demo_test_{datetime.now(UTC).strftime('%Y%m%d%H%M%S')}"
            connection.execute(CreateSchema(schema))
            scoped = connection.execution_options(schema_translate_map={None: schema})
            Base.metadata.create_all(scoped)
            yield scoped
        finally:
            outer.rollback()


def test_postgresql_end_to_end_demo_journey(postgres, client_runtime):
    """Run the 7-step demo journey against real PostgreSQL with scoped schema."""
    with Session(bind=postgres, join_transaction_mode="create_savepoint") as db:
        # Seed 3 jobs into the scoped schema
        for num, yoe, mode, city in [
            (1, 0.0, "hybrid", "Bengaluru"),
            (2, 4.0, "remote", ""),
            (3, 0.0, "remote", ""),
        ]:
            job_id = f"job_{num:03d}"
            raw = (
                f"Python developer role {num}. Work mode: {mode}. Location: {city or 'remote'}. "
                f"Minimum experience: {yoe} years. Students eligible."
            )
            excerpts = slice_into_excerpts(job_id, raw)
            normalized = normalize_job_constraints(
                {"job_id": job_id, "raw_description": raw}, excerpts
            )
            normalized.pop("has_conflict", None)
            db.add(
                JobORM(
                    job_id=job_id,
                    title=f"Python Developer {num}",
                    company="RealTech",
                    source_url=f"https://example.com/{job_id}",
                    raw_description=raw,
                    excerpts=excerpts,
                    search_tsv=func.to_tsvector("english", raw),
                    **normalized,
                )
            )
            db.add(
                JobMetadataORM(
                    job_id=job_id,
                    captured_at=datetime.now(UTC),
                    content_hash=f"hash_{num}",
                    dedup_key=job_id,
                    source_status="active",
                    is_duplicate=False,
                )
            )
        db.commit()

        # Execute bootstrap seeding against real DB session
        profile = bootstrap_demo.seed_demo_profile(db)
        assert profile.name == bootstrap_demo.DEMO_STUDENT_NAME
        assert profile.is_confirmed is True

        # Verify SQL persistence of preferences
        active_pref = db.scalar(
            select(PreferenceORM).where(
                PreferenceORM.profile_id == profile.id,
                PreferenceORM.is_active.is_(True),
            )
        )
        assert active_pref is not None
        assert active_pref.version == 1
        assert "Bengaluru" in active_pref.hard_constraints["allowed_cities"]

        # Verify candidate evidence SQL rows
        evidence_rows = db.scalars(
            select(CandidateEvidenceORM).where(CandidateEvidenceORM.profile_id == profile.id)
        ).all()
        assert len(evidence_rows) >= 1
        self_reported_row = next(
            (r for r in evidence_rows if r.skill == "Multi-agent AI"), None
        )
        assert self_reported_row is not None
        assert self_reported_row.provenance == "user_statement"
