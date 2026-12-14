"""Worker ownership and abrupt parent termination."""

import os
import signal
from pathlib import Path
from time import monotonic, sleep

import pytest
from sqlalchemy.orm import Session
from test_extraction_deadline_web import deny_network
from test_migrations_web import migrate, postgres_db  # noqa: F401 -- pytest fixture
from test_profiles_web import (
    BASE,
    mutation_headers,
    new_session,
    web_client,  # noqa: F401 -- pytest fixture
)
from test_tasks_web import search_input

from app.api.routes import spawn_context
from app.config import settings
from app.db.web_models import WebSearchTaskORM
from app.services.web_execution import WorkRef, run_child
from app.workers.web_worker import OwnershipLost, Worker, finish_search


def orphan_probe(sender, pid_file):
    deny_network()
    Path(pid_file).write_text(str(os.getpid()))
    sleep(25)
    sender.send(("result", True))


def parent_task(pid_file):
    run_child(orphan_probe, (pid_file,), 25)


def test_abrupt_parent_death_stops_spawn_child(tmp_path):
    marker = tmp_path / "pid"
    parent = spawn_context().Process(target=parent_task, args=(str(marker),))
    parent.start()
    try:
        until = monotonic() + 8
        while not marker.exists() or not marker.read_text():
            assert monotonic() < until
            sleep(0.05)
        child_pid = int(marker.read_text())
        os.kill(parent.pid, signal.SIGKILL)
        parent.join(timeout=5)
        assert parent.exitcode == -signal.SIGKILL
        status = Path(f"/proc/{child_pid}/stat")
        until = monotonic() + 5
        while status.exists():
            try:
                state = status.read_text().rsplit(")", 1)[1].split()[0]
            except FileNotFoundError:
                break
            if state == "Z":  # An orphan is reaped by the container/init, not pytest.
                break
            assert monotonic() < until
            sleep(0.05)
    finally:
        if parent.is_alive():
            parent.kill()
        parent.join()
        parent.close()


def test_single_owner_and_connection_loss(postgres_db):  # noqa: F811
    migrate(postgres_db)
    config = settings.model_copy(
        update={
            "DATABASE_URL": postgres_db.url.render_as_string(hide_password=False),
            "GEMINI_API_KEY": "",
        }
    )
    with Worker(config) as first:
        with pytest.raises(OwnershipLost, match="already owns"), Worker(config):
            pytest.fail("Second worker acquired ownership")
        first.owner.invalidate()
        with pytest.raises(OwnershipLost):
            first.poll()
    with Worker(config) as replacement:
        assert not replacement.poll()


def empty_result(sender, _config, _run_id, inputs, _seconds):
    deny_network()
    sender.send(
        (
            "result",
            {
                "values": {
                    "status": "completed",
                    "shortlist": [],
                    "needs_review_list": [],
                    "rejected_counterfactuals": [],
                    "total_tokens": 0,
                    "estimated_cost_usd": 0.0,
                    "latency_ms": 1.0,
                    "used_mock_fallback": True,
                },
                "receipts": [],
                "attempts": 0,
                "stopped": "",
                "inputs": ({}, inputs["candidate_evidence"], "2026-12-11T00:00:00Z"),
                "corpus_sha256": "a" * 64,
            },
        )
    )


def test_atomic_result_and_duplicate_completion(web_client):  # noqa: F811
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
    ).json()
    with Worker(config) as worker:
        assert worker.poll(child=empty_result)
    path = f"{BASE}/searches/{queued['run_id']}"
    assert client.get(path, headers=owner).json()["status"] == "completed"
    assert client.get(path + "/evidence", headers=owner).json()["candidate_evidence"]
    assert (
        client.get(path + "/trace", headers=owner).json()["page"]["events"][-1]["kind"]
        == "task_completed"
    )
    with Session(engine) as db, db.begin():
        task = db.get(WebSearchTaskORM, queued["task_id"])
        assert not finish_search(
            db,
            WorkRef(task.session_id, task.id, task.worker_id),
            error="worker_interrupted",
        )
