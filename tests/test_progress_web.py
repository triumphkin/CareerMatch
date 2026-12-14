"""A second connection sees committed stages while a spawned child is blocked."""

from concurrent.futures import ThreadPoolExecutor
from time import monotonic, sleep

from sqlalchemy import select
from sqlalchemy.orm import Session
from test_extraction_deadline_web import deny_network
from test_migrations_web import postgres_db  # noqa: F401 -- pytest fixture
from test_profiles_web import (
    BASE,
    mutation_headers,
    new_session,
    web_client,  # noqa: F401 -- pytest fixture
)
from test_tasks_web import search_input

from app.db.web_models import WebTaskEventORM
from app.services.web_progress import observe
from app.workers.web_worker import Worker


def staged_child(sender, _config, _run_id, _inputs, _seconds):
    deny_network()
    observe(sender.send, "start", "hydrate_context", {}, 0)
    sleep(30)


def test_committed_progress_before_child_finishes(web_client):  # noqa: F811
    client, engine = web_client
    config = client.app.state.web_settings.model_copy(
        update={
            "DATABASE_URL": engine.url.render_as_string(hide_password=False),
            "WEB_LOCAL_QUEUE_ENABLED": True,
            "GEMINI_API_KEY": "",
        }
    )
    client.app.state.web_settings = config
    owner = new_session(client)
    queued = client.post(
        BASE + "/search-tasks",
        headers=mutation_headers(owner),
        json=search_input(client, owner),
    )
    assert queued.status_code == 202
    task_id = queued.json()["task_id"]
    path = f"{BASE}/search-tasks/{task_id}"

    def process_one():
        with Worker(config) as worker:
            return worker.poll(child=staged_child)

    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(process_one)
        try:
            # HTTP authentication locks the session row. Check the commit from
            # another connection without competing with the one-shot claim.
            query = select(WebTaskEventORM.seq).where(
                WebTaskEventORM.task_id == task_id,
                WebTaskEventORM.payload["stage"].as_string() == "hydration",
            )
            deadline = monotonic() + 15
            with Session(engine) as observer:
                while observer.scalar(query) is None:
                    if future.done() or monotonic() >= deadline:
                        status = client.get(path, headers=owner).json()
                        claimed = future.result() if future.done() else "in flight"
                        raise AssertionError(
                            f"Hydration was not committed: worker={claimed}, "
                            f"status={status['status']}, error={status['error']}"
                        )
                    sleep(0.05)
            assert not future.done()
            events = client.get(path + "/events", headers=owner)
            assert events.status_code == 200
            assert any(event["stage"] == "hydration" for event in events.json()["events"])
        finally:
            cancel = client.post(path + "/cancel", headers=mutation_headers(owner))
        assert cancel.status_code == 202
        assert future.result(timeout=5)
    assert client.get(path, headers=owner).json()["status"] == "cancelled"
