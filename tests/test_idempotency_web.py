"""Retry identity and request digest checks for F07."""

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session
from test_migrations_web import postgres_db  # noqa: F401 -- shared fixture
from test_profiles_web import (
    BASE,
    CONFIRM,
    mutation_headers,
    new_session,
    sample,
    web_client,  # noqa: F401 -- shared pytest fixture
)

from app.db.models import SearchRunORM, TraceORM
from app.services.web_idempotency import request_digest
from app.services.web_sessions import SessionAccessError
from app.web.mutation_guard import idempotency_key


@pytest.mark.parametrize("values", [None, ["a", "b"], ["a,b"], ["x" * 129], ["a b"]])
def test_mutation_key_and_digest(values):
    with pytest.raises(SessionAccessError, match="invalid_request"):
        idempotency_key(values)
    assert idempotency_key(["sample-retry_1"]) == "sample-retry_1"
    first = {"body": {"b": 2, "a": 1}, "profile_id": "one"}
    assert request_digest(first) == request_digest(
        {"profile_id": "one", "body": {"a": 1, "b": 2}}
    )
    assert request_digest(first) != request_digest({**first, "profile_id": "two"})


def test_profile_mutation_replays_and_conflicts(web_client):  # noqa: F811
    client, _ = web_client
    session = new_session(client)
    initial = sample(client, session, "sample-key")
    path = BASE + "/profiles/" + initial["profile_id"]
    confirm_key = mutation_headers(session, "confirm-key")
    confirmed = client.post(path + "/confirm", headers=confirm_key, json=CONFIRM)
    assert confirmed.status_code == 200
    patch_key = mutation_headers(session, "patch-key")
    patch = {
        "expected_version": 1,
        "reason": "refine",
        "soft_preferences": {"prefer_startup": True},
    }
    patched = client.patch(path + "/preferences", headers=patch_key, json=patch)
    assert patched.status_code == 200
    assert (
        client.patch(path + "/preferences", headers=patch_key, json=patch).json()
        == patched.json()
    )
    assert (
        client.post(path + "/confirm", headers=confirm_key, json=CONFIRM).json()
        == confirmed.json()
    )
    assert sample(client, session, "sample-key") == initial
    status = client.patch(
        path + "/preferences", headers=patch_key, json={**patch, "reason": "changed"}
    )
    assert (
        status.status_code == 409
        and status.json()["error"]["code"] == "idempotency_conflict"
    )
    upload = mutation_headers(session, "upload-key")
    for resume, expected in (("text", 503), ("text", 503), ("changed", 409)):
        assert (
            client.post(
                BASE + "/profiles",
                headers=upload,
                json={"name": "Demo", "raw_text": resume},
            ).status_code
            == expected
        )
    assert (
        client.post(
            BASE + "/profiles/sample",
            headers=session,
            json={"sample_id": "demo_student_v1"},
        ).status_code
        == 422
    )


def test_feedback_deduplicates_and_checks_ownership(web_client):  # noqa: F811
    client, engine = web_client
    owner, stranger = new_session(client), new_session(client)
    profile = sample(client, owner)
    with Session(engine) as db:
        db.add(
            SearchRunORM(
                run_id="feedback-run",
                profile_id=profile["profile_id"],
                profile_version=1,
                preference_version=1,
                query="test",
                system_variant="retrieval_only",
                status="completed",
                shortlist=[{"job_id": "job_001"}],
            )
        )
        db.commit()
    url = BASE + "/feedback"
    request = {"run_id": "feedback-run", "job_id": "job_001", "relevance": "relevant"}
    headers = mutation_headers(owner, "feedback-key")
    assert (
        client.post(url, headers=mutation_headers(stranger), json=request).status_code
        == 404
    )
    assert (
        client.post(
            url, headers=headers, json={**request, "job_id": "job_002"}
        ).status_code
        == 422
    )
    saved = client.post(url, headers=headers, json=request)
    assert saved.status_code == 201
    assert client.post(url, headers=headers, json=request).json() == saved.json()
    with Session(engine) as db:
        assert (
            len(
                list(
                    db.scalars(
                        select(TraceORM).where(TraceORM.tool_or_action == "feedback")
                    )
                )
            )
            == 1
        )
