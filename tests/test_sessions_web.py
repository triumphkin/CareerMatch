"""F05 ownership/deletion use real PostgreSQL; no model calls or provider mocks."""

import socket
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session
from starlette.requests import Request
from test_migrations_web import migrate, postgres_db  # noqa: F401 -- shared real DB fixture

from app.config import settings
from app.db.models import CandidateEvidenceORM, CandidateProfileORM, JobORM
from app.db.web_models import WebProfileOwnershipORM
from app.main import create_app
from app.services import web_sessions as service
from app.web.dependencies import get_web_db, require_service

CONFIG = settings.model_copy(
    update={
        "WEB_MODE": "local",
        "WEB_SERVICE_TOKEN": "test-service-" * 4,
        "WEB_PAID_WORK_ENABLED": False,
    }
)


@pytest.mark.parametrize("credential", [None, "forged", CONFIG.WEB_SERVICE_TOKEN])
def test_service_boundary_and_production_configuration(credential):
    headers = (
        [] if credential is None else [(b"x-cm-service-token", credential.encode())]
    )
    app = create_app(web_settings=CONFIG)
    request = Request({"type": "http", "headers": headers, "app": app})
    if credential == CONFIG.WEB_SERVICE_TOKEN:
        require_service(request)
    else:
        with pytest.raises(service.SessionAccessError, match="service_forbidden"):
            require_service(request)
    production = create_app(
        web_settings=CONFIG.model_copy(update={"WEB_MODE": "production"})
    )
    assert not {
        "/profiles",
        "/searches",
        "/feedback",
        "/docs",
        "/redoc",
        "/openapi.json",
    } & set(production.openapi()["paths"])
    assert production.docs_url is production.redoc_url is production.openapi_url is None
    paid = CONFIG.model_copy(
        update={"WEB_PAID_WORK_ENABLED": True, "GEMINI_API_KEY": "test-only"}
    )
    assert create_app(web_settings=paid).state.session_lifecycle.supports_paid_work
    with pytest.raises(ValueError, match="explicitly wired work lifecycle"):
        create_app(web_settings=paid, session_lifecycle=service.NoWorkLifecycle())


@pytest.fixture
def database(postgres_db):  # noqa: F811 -- pytest injects the imported shared fixture
    migrate(postgres_db)
    return postgres_db


def test_postgresql_isolation_expiry_and_deletion(database):
    with Session(database, expire_on_commit=False) as db:
        a, token = service.create_session(db, CONFIG)
        b, other = service.create_session(db, CONFIG)
        db.add_all([CandidateProfileORM(id=x, name=x) for x in ("a", "b")])
        db.flush()
        db.add_all(
            [
                WebProfileOwnershipORM(profile_id=x, session_id=s.id)
                for x, s in (("a", a), ("b", b))
            ]
        )
        db.add(
            CandidateEvidenceORM(
                evidence_id="ev_a",
                profile_id="a",
                skill="Python",
                source_type="resume_statement",
                verification_status="resume_claimed",
                source_excerpt="private",
                source_id="resume_text",
            )
        )
        db.add(
            JobORM(
                job_id="job_001",
                title="Shared",
                company="Test",
                source_url="https://example.invalid",
                raw_description="corpus",
            )
        )
        db.commit()
        assert a.token_hash != token and service.authenticate(db, token).id == a.id
        assert service.require_owned_profile(db, a, "a").id == "a"
        with pytest.raises(service.SessionAccessError, match="not_found"):
            service.require_owned_profile(db, b, "a")
        b.created_at = datetime.now(UTC) - timedelta(days=2)
        b.expires_at = datetime.now(UTC) - timedelta(days=1)
        db.commit()
        with pytest.raises(service.SessionAccessError, match="session_expired"):
            service.authenticate(db, other)
        row, receipt = service.request_deletion(
            db, token, CONFIG, service.NoWorkLifecycle()
        )
        assert row.deleted_at and service.read_deletion(db, receipt).status == "deleted"
        assert (
            service.request_deletion(db, token, CONFIG, service.NoWorkLifecycle())[1]
            == receipt
        )
        for candidate in (token, receipt):
            with pytest.raises(service.SessionAccessError):
                service.authenticate(db, candidate)
        assert db.get(CandidateProfileORM, "a") is None and db.get(
            CandidateProfileORM, "b"
        )
        assert db.get(CandidateEvidenceORM, "ev_a") is None and db.get(
            JobORM, "job_001"
        )
        assert (
            service.cleanup_expired_sessions(db, CONFIG, service.NoWorkLifecycle()) == 1
        )


def test_postgresql_revocation_serializes_and_pending_is_honest(database):
    class Pending(service.NoWorkLifecycle):
        def is_drained(self, db, session_id):
            return False

    with (
        Session(database, expire_on_commit=False) as first,
        Session(database) as second,
    ):
        row, token = service.create_session(first, CONFIG)
        first.commit()
        service.authenticate(first, token)  # Admission retains the session lock.
        second.execute(text("SET LOCAL lock_timeout = '100ms'"))
        with pytest.raises(OperationalError):
            service.authenticate(second, token, deletion=True)
        second.rollback()
        first.rollback()
        row, receipt = service.request_deletion(first, token, CONFIG, Pending())
        assert service.read_deletion(second, receipt).status == "pending"
        with pytest.raises(service.SessionAccessError, match="session_revoked"):
            service.authenticate(second, token)
        second.rollback()
        service.finish_deletion(first, row.id, service.NoWorkLifecycle())
        assert service.read_deletion(second, receipt).work_drained


def test_postgresql_session_http_contract(database, monkeypatch):
    try:
        a, b = socket.socketpair()
        with a, b:
            a.send(b"x")
            assert b.recv(1) == b"x"
    except OSError:
        pytest.fail("BLOCKED: TestClient local socket wake-ups denied", pytrace=False)
    monkeypatch.setattr("app.main.engine", database)
    app = create_app(web_settings=CONFIG.model_copy(update={"WEB_MODE": "production"}))

    def db():
        with Session(database, expire_on_commit=False) as session:
            yield session

    app.dependency_overrides[get_web_db] = db
    headers = {"x-cm-service-token": CONFIG.WEB_SERVICE_TOKEN}
    with TestClient(app) as client:
        assert client.post("/web/v1/sessions").status_code == 403
        assert client.get("/docs").status_code == 404
        created = client.post("/web/v1/sessions", headers=headers)
        assert (
            created.status_code == 201
            and created.headers["cache-control"] == "no-store"
        )
        headers["x-cm-session-token"] = created.json()["session_token"]
        assert (
            "session_token" not in client.get("/web/v1/session", headers=headers).json()
        )
        result = client.delete("/web/v1/session", headers=headers)
        assert result.status_code == 200 and result.json()["deletion"]["work_drained"]
        assert client.get("/web/v1/session", headers=headers).status_code == 403
        headers["x-cm-deletion-receipt"] = result.json()["receipt_token"]
        assert (
            client.get("/web/v1/session/deletion", headers=headers).json()["status"]
            == "deleted"
        )
