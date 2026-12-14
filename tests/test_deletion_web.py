"""A revoked session blocks publication, then removes private operation data."""

from sqlalchemy.orm import Session
from test_migrations_web import postgres_db  # noqa: F401 -- pytest fixture
from test_profiles_web import BASE, new_session, web_client  # noqa: F401 -- pytest fixture

from app.db.web_models import WebExtractionORM, WebMutationORM, WebQuotaORM
from app.services.web_execution import admit_extraction, run_extraction
from app.services.web_idempotency import reserve_mutation
from app.services.web_sessions import authenticate
from app.web.profile_routes import ProfileUpload


def test_revoked_extraction_completes_deletion_without_resetting_quota(web_client):  # noqa: F811
    client, engine = web_client
    config = client.app.state.web_settings
    owner = new_session(client)
    token = owner["x-cm-session-token"]
    with Session(engine) as db, db.begin():
        session = authenticate(db, token)
        mutation, _ = reserve_mutation(
            db, session, "profile_upload", "once", {"example": True}
        )
        op = admit_extraction(db, session, mutation, config, None)
        session_id, operation_id, deadline = session.id, op.id, op.deadline_at
    pending = client.delete(BASE + "/session", headers=owner)
    assert (
        pending.status_code == 202 and pending.json()["deletion"]["status"] == "pending"
    )
    assert (
        client.get(
            BASE + f"/profile-operations/{operation_id}", headers=owner
        ).status_code
        == 403
    )
    result, error = run_extraction(
        engine,
        config,
        session_id,
        operation_id,
        deadline,
        ProfileUpload("Private", raw_text="private"),
    )
    assert result is None and error == "extraction_indeterminate"
    rerun = client.delete(BASE + "/session", headers=owner)
    assert rerun.status_code == 200
    assert rerun.json()["receipt_token"] == pending.json()["receipt_token"]
    with Session(engine) as db:
        assert db.get(WebExtractionORM, operation_id) is None
        assert db.get(WebMutationORM, operation_id) is None
        assert db.get(WebQuotaORM, (deadline.date(), "extraction", "global")).count == 1
