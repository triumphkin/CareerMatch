"""Short committed progress writes and conversion of hydrated inputs for the web."""

import json
from datetime import UTC, datetime
from hashlib import sha256

from app.db.web_models import WebSearchTaskORM, WebSessionORM, WebTaskEventORM
from app.services.web_tasks import event_page
from app.web.contracts import EvidenceSnapshot, ProgressEvent, TraceResponse

STAGES = {
    "discovery": "discovery",
    "hydrate_context": "hydration",
    "matching": "matching",
    "verification": "verification",
    "finalize": "finalizing",
}


def locked_work(db, ref):
    session = db.get(
        WebSessionORM, ref.session_id, with_for_update=True, populate_existing=True
    )
    task = db.get(
        WebSearchTaskORM, ref.task_id, with_for_update=True, populate_existing=True
    )
    if (
        session is None
        or task is None
        or task.worker_id != ref.worker_id
        or task.session_id != session.id
    ):
        return None, None
    return session, task


def publish_progress(db, ref, events):
    session, task = locked_work(db, ref)
    if (
        task is None
        or task.status != "running"
        or session.revoked_at
        or session.expires_at <= datetime.now(UTC)
        or task.deadline_at <= datetime.now(UTC)
    ):
        return False
    for fields in events:
        event = ProgressEvent(
            task_id=task.id,
            run_id=task.run_id,
            seq=task.last_event_seq + 1,
            **fields,
        )
        db.add(
            WebTaskEventORM(
                task_id=task.id, seq=event.seq, payload=event.model_dump(mode="json")
            )
        )
        task.active_stage = event.stage
        task.last_event_seq = event.seq
    return True


def observe(send, phase, node, state, duration):
    stage = STAGES.get(node)
    if stage is None:
        return
    attempt = (
        state.get("correction_count", 0)
        if stage in ("matching", "verification", "finalizing")
        else 0
    )
    correction = (
        node == "verification"
        and phase == "finish"
        and state.get("verification_route") == "matching"
    )
    if correction:
        attempt = 0
    summary = {
        "correction_count": state.get("correction_count", 0),
        "model_calls": state.get("model_calls", 0),
    }
    event = {
        "stage": stage,
        "attempt": attempt,
        "kind": "stage_started" if phase == "start" else "stage_completed",
        "occurred_at": datetime.now(UTC).isoformat(),
        "duration_ms": duration,
        "summary": summary,
    }
    if correction:
        send(
            (
                "progress",
                [
                    event,
                    {
                        **event,
                        "kind": "correction_requested",
                        "attempt": 1,
                        "duration_ms": 0,
                        "summary": {**summary, "reason_code": "correction_required"},
                    },
                ],
            )
        )
    else:
        send(("progress", [event]))


def _digest(value):
    return sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest()


def job_source(job, meta, checks):
    excerpts = job.excerpts
    return {
        "job_id": job.job_id,
        "title": job.title,
        "company": job.company,
        "source_url": job.source_url,
        "captured_at": meta.captured_at.isoformat(),
        "content_sha256": meta.content_hash,
        "source_status": meta.source_status,
        "norm_work_mode": job.norm_work_mode,
        "norm_remote_region": job.norm_remote_region,
        "norm_cities": job.norm_cities,
        "norm_student_eligible": job.norm_student_eligible,
        "norm_degree_completed_required": job.norm_degree_completed_required,
        "norm_min_yoe": job.norm_min_yoe,
        "excerpts": excerpts,
        "constraint_checks": [
            {
                **check,
                "source_excerpt_ids": [
                    ref for ref in check["source_excerpt_ids"] if ref in excerpts
                ],
            }
            for check in checks
        ],
    }


def evidence_snapshot(task, inputs, corpus_sha256):
    if inputs is None:
        return None
    jobs, evidence, captured_at = inputs
    return EvidenceSnapshot.model_validate(
        {
            "run_id": task.run_id,
            "profile_id": task.profile_id,
            "profile_version": task.input_snapshot["profile_version"],
            "preference_version": task.input_snapshot["preference_version"],
            "corpus_sha256": corpus_sha256,
            "candidate_content_sha256": _digest(evidence),
            "captured_at": captured_at,
            "provenance": task.provenance,
            "candidate_evidence": {item["evidence_id"]: item for item in evidence},
            "jobs": jobs,
            "unavailable_references": [],
        }
    ).model_dump(mode="json")


def trace_snapshot(db, task):
    db.flush()
    return TraceResponse(
        run_id=task.run_id, task_id=task.id, page=event_page(db, task, 0)
    ).model_dump(mode="json")
