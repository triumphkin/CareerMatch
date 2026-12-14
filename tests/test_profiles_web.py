"""F06 profiles over HTTP with a disposable PostgreSQL database."""

import socket
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from test_migrations_web import migrate, postgres_db  # noqa: F401 -- shared fixture

from app.config import settings
from app.main import create_app
from app.services import profile_service
from app.web.contracts import WEB_MAX_PDF_BYTES, WEB_MAX_REQUEST_BYTES
from app.web.dependencies import get_web_db

BASE = "/web/v1"
TOKEN = "test-service-" * 4
SERVICE = {"x-cm-service-token": TOKEN}
CONFIRM = {
    "hard_constraints": {"allowed_work_modes": ["remote"], "allowed_cities": []},
    "soft_preferences": {"target_roles": [], "preferred_skills": []},
}


@pytest.fixture
def web_client(postgres_db, monkeypatch):  # noqa: F811 -- pytest injects the imported fixture
    try:
        a, b = socket.socketpair()
        with a, b:
            a.send(b"x")
            assert b.recv(1) == b"x"
    except OSError:
        pytest.fail("BLOCKED: TestClient local socket wake-ups denied", pytrace=False)
    migrate(postgres_db)
    config = settings.model_copy(
        update={
            "WEB_MODE": "local",
            "WEB_SERVICE_TOKEN": TOKEN,
            "WEB_PAID_WORK_ENABLED": False,
        }
    )
    app = create_app(web_settings=config)

    def db():
        with Session(postgres_db, autoflush=False, expire_on_commit=False) as session:
            yield session

    def reject_provider(*args, **kwargs):
        pytest.fail("F06 must not run a personal extraction or sample provider")

    monkeypatch.setattr(profile_service, "extract_resume_evidence", reject_provider)
    app.dependency_overrides[get_web_db] = db
    with TestClient(app) as client:
        yield client, postgres_db


def new_session(client):
    response = client.post(BASE + "/sessions", headers=SERVICE)
    assert response.status_code == 201
    return {**SERVICE, "x-cm-session-token": response.json()["session_token"]}


def mutation_headers(headers, key=None):
    return {**headers, "Idempotency-Key": key or uuid4().hex}


def sample(client, headers, key=None):
    response = client.post(
        BASE + "/profiles/sample",
        headers=mutation_headers(headers, key),
        json={"sample_id": "demo_student_v1"},
    )
    assert response.status_code == 201
    return response.json()


def test_sample_restore_and_review(web_client):
    client, _ = web_client
    a, b = new_session(client), new_session(client)
    profile, other = sample(client, a), sample(client, b)
    assert profile["origin"] == "sample" and profile["extraction_operation_id"] is None
    assert profile["profile_id"] != other["profile_id"]
    assert {e["evidence_id"] for e in profile["evidence"]}.isdisjoint(
        e["evidence_id"] for e in other["evidence"]
    )
    path = BASE + "/profiles/" + profile["profile_id"]
    assert client.get(path, headers=b).status_code == 404
    assert client.get(path + "/extraction", headers=b).status_code == 404
    assert (
        client.post(
            path + "/confirm", headers=mutation_headers(b), json=CONFIRM
        ).status_code
        == 404
    )
    preview = client.get(path + "/extraction", headers=a)
    assert preview.headers["cache-control"] == "no-store"
    assert (
        preview.json()["origin"] == "fictional_sample"
        and "(fictional student)" in preview.json()["text"]
    )
    confirmation = {
        **CONFIRM,
        "confirmed_evidence_ids": [profile["evidence"][0]["evidence_id"]],
        "self_reported_skills": [{"skill": "SQL", "statement": "I studied SQL."}],
    }
    confirmed = client.post(
        path + "/confirm", headers=mutation_headers(a), json=confirmation
    )
    assert confirmed.status_code == 200
    assert {item["skill"] for item in confirmed.json()["evidence"]} == {"Python", "SQL"}
    assert (
        client.post(
            path + "/confirm", headers=mutation_headers(a), json=confirmation
        ).json()["error"]["code"]
        == "already_confirmed"
    )
    patch = {
        "expected_version": 1,
        "reason": "Refine",
        "soft_preferences": {"prefer_startup": True},
    }
    assert (
        client.patch(
            path + "/preferences", headers=mutation_headers(a), json=patch
        ).json()["version"]
        == 2
    )
    conflict = client.patch(
        path + "/preferences", headers=mutation_headers(a), json=patch
    )
    assert (
        conflict.status_code == 409
        and conflict.json()["current_preference_version"] == 2
    )
    with TestClient(client.app) as restored_client:
        restored = restored_client.get(path, headers=a).json()
    assert restored["preferences"]["hard_constraints"]["allowed_cities"] == []
    assert restored["preferences"]["version"] == 2


def test_personal_upload_bounds_and_admission(web_client):
    client, _ = web_client
    headers = new_session(client)
    endpoint = BASE + "/profiles"
    for args, status in [
        ({"json": {"name": "Personal", "raw_text": "Text"}}, 503),
        ({"json": {"name": "Personal", "raw_text": "x" * 100_001}}, 422),
        ({"json": {"name": "Personal", "raw_text": "Text", "file": "both"}}, 422),
        (
            {
                "data": {"name": "Personal"},
                "files": {"file": ("x.pdf", b"%PDF-test", "application/pdf")},
            },
            503,
        ),
        (
            {
                "data": {"name": "Personal", "raw_text": "both"},
                "files": {"file": ("x.pdf", b"%PDF-test", "application/pdf")},
            },
            422,
        ),
        (
            {
                "data": {"name": "Personal"},
                "files": {
                    "file": (
                        "x.pdf",
                        b"%PDF-" + b"x" * WEB_MAX_PDF_BYTES,
                        "application/pdf",
                    )
                },
            },
            413,
        ),
        ({"content": b"x" * (WEB_MAX_REQUEST_BYTES + 1)}, 413),
    ]:
        assert (
            client.post(endpoint, headers=mutation_headers(headers), **args).status_code
            == status
        )
    assert (
        client.get(BASE + "/session", headers=headers).json()["active_profile_id"]
        is None
    )
