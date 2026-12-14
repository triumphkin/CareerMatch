"""F07 PostgreSQL claims, retries, cancellation and pinned search inputs."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from sqlalchemy import func, select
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

from app.db.models import SearchRunORM
from app.db.web_models import WebSearchTaskORM
from app.services.web_tasks import claim_next_task, reconcile_stopped_worker


def search_input(client, owner):
    profile = sample(client, owner)
    url = f"{BASE}/profiles/{profile['profile_id']}/confirm"
    assert (
        client.post(url, headers=mutation_headers(owner), json=CONFIRM).status_code
        == 200
    )
    return {
        "profile_id": profile["profile_id"],
        "expected_profile_version": profile["profile_version"],
        "expected_preference_version": 1,
        "user_query": "software intern",
        "system_variant": "retrieval_only",
        "source_mode": "synthetic",
    }


def concurrently(call):
    barrier = Barrier(2, timeout=5)

    def run(index):
        barrier.wait()
        return call(index)

    with ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(run, range(2)))


def test_durable_submit_concurrent_claim_and_recovery(web_client):  # noqa: F811
    client, engine = web_client
    config = client.app.state.web_settings
    owner, stranger = new_session(client), new_session(client)
    body = search_input(client, owner)
    url = BASE + "/search-tasks"
    headers = mutation_headers(owner, "submit-once")
    assert client.post(url, headers=headers, json=body).status_code == 503
    client.app.state.web_settings = config.model_copy(
        update={"WEB_LOCAL_QUEUE_ENABLED": True}
    )
    for change, expected in (
        ({"source_mode": "live_listings"}, 422),
        ({"timeout_seconds": 121}, 422),
        ({"expected_profile_version": body["expected_profile_version"] + 1}, 409),
        ({"expected_preference_version": 2}, 409),
    ):
        assert (
            client.post(url, headers=headers, json={**body, **change}).status_code
            == expected
        )
    submissions = concurrently(lambda _: client.post(url, headers=headers, json=body))
    assert all(response.status_code == 202 for response in submissions)
    queued = submissions[0].json()
    assert queued == submissions[1].json() and queued["status"] == "queued"
    assert (
        client.post(
            url, headers=headers, json={**body, "user_query": "different"}
        ).status_code
        == 409
    )
    busy = client.post(url, headers=mutation_headers(owner), json=body)
    assert busy.status_code == 429 and busy.json()["operation_id"] == queued["task_id"]
    task_url = f"{url}/{queued['task_id']}"
    assert client.get(task_url, headers=stranger).status_code == 404
    assert client.get(task_url + "/events", headers=stranger).status_code == 404
    assert (
        client.post(
            task_url + "/cancel", headers=mutation_headers(stranger)
        ).status_code
        == 404
    )
    assert (
        client.get(task_url + "/events?after_seq=-1", headers=owner).status_code == 422
    )
    assert (
        client.get(task_url + "/events?after_seq=2", headers=owner).status_code == 422
    )
    patch_url = f"{BASE}/profiles/{body['profile_id']}/preferences"
    patch = {
        "expected_version": 1,
        "reason": "refine",
        "soft_preferences": {"prefer_startup": True},
    }
    assert (
        client.patch(patch_url, headers=mutation_headers(owner), json=patch).status_code
        == 200
    )

    def claim(index):
        with Session(engine) as db, db.begin():
            task = claim_next_task(db, f"worker-{index}")
            return task.worker_id if task else None

    workers = [worker for worker in concurrently(claim) if worker is not None]
    assert len(workers) == 1
    with Session(engine) as db:
        task = db.get(WebSearchTaskORM, queued["task_id"])
        session_id = task.session_id
        assert task.input_snapshot["preference_version"] == 1
        assert task.input_snapshot["soft_preferences"]["prefer_startup"] is False
        assert db.scalar(select(func.count()).select_from(SearchRunORM)) == 1
    events = client.get(task_url + "/events?after_seq=1", headers=owner).json()
    assert [event["kind"] for event in events["events"]] == ["task_started"]
    cancel = mutation_headers(owner, "cancel-once")
    for _ in range(2):
        cancelled = client.post(task_url + "/cancel", headers=cancel)
        assert (
            cancelled.status_code == 202 and cancelled.json()["status"] == "cancelling"
        )
    assert client.delete(BASE + "/session", headers=owner).status_code == 202
    with Session(engine) as db, db.begin():
        assert reconcile_stopped_worker(db, session_id, queued["task_id"], workers[0])
        assert not reconcile_stopped_worker(
            db, session_id, queued["task_id"], workers[0]
        )
        assert claim_next_task(db, "other") is None
    assert client.delete(BASE + "/session", headers=owner).status_code == 200


def test_queued_cancellation_and_terminal_replay(web_client):  # noqa: F811
    client, engine = web_client
    client.app.state.web_settings = client.app.state.web_settings.model_copy(
        update={"WEB_LOCAL_QUEUE_ENABLED": True, "WEB_TASK_CAPACITY": 1}
    )
    owner, other = new_session(client), new_session(client)
    body, other_body = search_input(client, owner), search_input(client, other)
    url = BASE + "/search-tasks"
    headers = mutation_headers(owner, "submit")
    queued = client.post(url, headers=headers, json=body)
    assert queued.status_code == 202
    assert (
        client.post(url, headers=mutation_headers(other), json=other_body).status_code
        == 429
    )
    task_url = f"{url}/{queued.json()['task_id']}"
    cancel = mutation_headers(owner, "cancel")
    first = client.post(task_url + "/cancel", headers=cancel)
    assert first.status_code == 200 and first.json()["status"] == "cancelled"
    assert client.post(task_url + "/cancel", headers=cancel).json() == first.json()
    assert client.post(url, headers=headers, json=body).json() == first.json()
    with Session(engine) as db:
        assert claim_next_task(db, "worker") is None
