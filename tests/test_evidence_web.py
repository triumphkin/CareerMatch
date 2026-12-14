"""F06 evidence, results and trace HTTP checks with explicit fictional inputs."""

import json
from pathlib import Path

import pytest
from sqlalchemy.orm import Session
from test_migrations_web import postgres_db  # noqa: F401 -- fixture for web_client
from test_profiles_web import (
    BASE,
    CONFIRM,
    mutation_headers,
    new_session,
    sample,
    web_client,  # noqa: F401 -- shared pytest fixture
)

from app.db.models import JobORM, SearchRunORM, TraceORM
from app.db.web_models import WebRunSnapshotORM
from app.services.web_evidence import capture_run_snapshot
from app.services.web_sessions import authenticate
from app.web.contracts import EvidenceSnapshot, SearchResult, TraceResponse

FIXTURES = Path(__file__).parent / "fixtures" / "web"
MISSING = "ev_0123456789abcdef0123456789abcdef"


def payload(name):
    return json.loads((FIXTURES / name).read_text())["payload"]


@pytest.mark.parametrize("with_snapshot", [False, True])
def test_owned_run_surfaces_and_pinned_evidence(web_client, with_snapshot):  # noqa: F811
    client, engine = web_client
    owner, stranger = new_session(client), new_session(client)
    profile = sample(client, owner)
    profile_path = BASE + "/profiles/" + profile["profile_id"]
    assert (
        client.post(
            profile_path + "/confirm", headers=mutation_headers(owner), json=CONFIRM
        ).status_code
        == 200
    )

    result = payload("pass_unknown_reject.json")
    snapshot = payload("evidence_snapshot.json")
    result["shortlist"][0]["supported_matches"][0]["candidate_evidence_ids"] = [MISSING]
    result["profile_id"] = snapshot["profile_id"] = profile["profile_id"]
    result["profile_version"] = snapshot["profile_version"] = profile["profile_version"]
    snapshot["candidate_evidence"] = {e["evidence_id"]: e for e in profile["evidence"]}
    evidence = EvidenceSnapshot.model_validate(snapshot) if with_snapshot else None
    typed_result = SearchResult.model_validate(result)
    trace = TraceResponse.model_validate(payload("trace.json"))
    run_id = typed_result.run_id

    with Session(engine) as db:
        session = authenticate(db, owner["x-cm-session-token"])
        db.add(
            SearchRunORM(
                **typed_result.model_dump(
                    exclude={"task_id", "provenance", "usage_complete", "created_at"}
                )
            )
        )
        db.add(
            JobORM(
                job_id="job_001",
                source_url="https://example.invalid",
                title="Mutable",
                company="Fixture",
                raw_description="Original",
            )
        )
        db.flush()
        db.add(
            TraceORM(
                run_id=run_id,
                step_index=0,
                agent_name="matching",
                tool_or_action="run_node",
                outcome="success",
                payload_summary={"resume": "PRIVATE TRACE TEXT"},
            )
        )
        capture_run_snapshot(
            db,
            session,
            run_id,
            provenance=typed_result.provenance,
            evidence=evidence,
            trace=trace,
        )
        with pytest.raises(ValueError, match="already exists"):
            capture_run_snapshot(
                db,
                session,
                run_id,
                provenance=typed_result.provenance,
                evidence=evidence,
                trace=trace,
            )
        db.commit()

    path = BASE + "/searches/" + run_id
    for suffix in ("", "/evidence", "/trace"):
        assert client.get(path + suffix, headers=stranger).status_code == 404
    restored = client.get(path, headers=owner)
    assert (
        restored.status_code == 200
        and restored.json()["shortlist"] == result["shortlist"]
    )
    redacted = client.get(path + "/trace", headers=owner)
    assert redacted.status_code == 200 and redacted.json()["page"]["events"]
    assert "PRIVATE TRACE TEXT" not in redacted.text

    first = client.get(path + "/evidence", headers=owner)
    if with_snapshot:
        assert first.status_code == 200
        assert {
            "reference_id": MISSING,
            "reason_code": "not_in_snapshot",
        } in first.json()["unavailable_references"]
        with Session(engine) as db:
            db.get(JobORM, "job_001").raw_description = "Changed after capture"
            db.commit()
        patch = {
            "expected_version": 1,
            "reason": "Change",
            "soft_preferences": {"prefer_startup": True},
        }
        assert (
            client.patch(
                profile_path + "/preferences",
                headers=mutation_headers(owner),
                json=patch,
            ).status_code
            == 200
        )
        assert client.get(path + "/evidence", headers=owner).json() == first.json()
    else:
        assert first.status_code == 409 and first.json()["error"]["code"] == "not_ready"

    assert client.delete(BASE + "/session", headers=owner).status_code == 200
    with Session(engine) as db:
        assert db.get(WebRunSnapshotORM, run_id) is None
        assert db.get(JobORM, "job_001") is not None
