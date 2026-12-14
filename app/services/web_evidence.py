"""Persist and read run-pinned inputs without consulting mutable job rows."""

from pydantic import TypeAdapter, ValidationError
from sqlalchemy.dialects.postgresql import insert

from app.db.web_models import WebRunSnapshotORM
from app.services.web_sessions import SessionAccessError, require_owned_run
from app.web.contracts import (
    EvidenceId,
    EvidenceSnapshot,
    ExcerptId,
    Provenance,
    TraceResponse,
    UnavailableReference,
)

_reference = TypeAdapter(EvidenceId | ExcerptId)


def capture_run_snapshot(
    db,
    session,
    run_id: str,
    *,
    provenance: Provenance,
    evidence: EvidenceSnapshot | None,
    trace: TraceResponse,
):
    """Insert once; the caller owns the transaction and supplies hydrated inputs.

    F08 will supply real committed events and graph inputs. The trace DTO is
    an allowlist of structured fields and cannot carry legacy free-text payloads.
    """
    run = require_owned_run(db, session, run_id)
    if (
        trace.run_id != run_id
        or provenance.used_mock_fallback != run.used_mock_fallback
    ):
        raise ValueError("Run metadata does not match the owned run")
    if evidence is not None and (
        (
            evidence.run_id,
            evidence.profile_id,
            evidence.profile_version,
            evidence.preference_version,
        )
        != (run_id, run.profile_id, run.profile_version, run.preference_version)
        or evidence.provenance != provenance
    ):
        raise ValueError("Evidence does not match the pinned run")
    inserted = db.scalar(
        insert(WebRunSnapshotORM)
        .values(
            run_id=run_id,
            task_id=trace.task_id,
            provenance=provenance.model_dump(mode="json"),
            evidence=evidence.model_dump(mode="json") if evidence is not None else None,
            trace=trace.model_dump(mode="json"),
        )
        .on_conflict_do_nothing()
        .returning(WebRunSnapshotORM.run_id)
    )
    if inserted is None:
        raise ValueError("Run or task snapshot already exists")


def owned_run_snapshot(db, session, run_id):
    run = require_owned_run(db, session, run_id)
    snapshot = db.get(WebRunSnapshotORM, run_id)
    if snapshot is None:
        raise SessionAccessError("not_ready")
    return run, snapshot


def _citations(run):
    for job in run.shortlist + run.needs_review_list:
        for match in job["supported_matches"]:
            yield from match["candidate_evidence_ids"]
            yield from match["job_excerpt_ids"]
        for check in job["constraint_checks"]:
            yield from check["source_excerpt_ids"]
    for job in run.rejected_counterfactuals:
        for check in job["failed_constraints"]:
            yield from check["source_excerpt_ids"]


def read_evidence(run, stored):
    if stored.evidence is None:
        raise SessionAccessError("not_ready")
    snapshot = EvidenceSnapshot.model_validate(stored.evidence)
    resolved = set(snapshot.candidate_evidence)
    resolved.update(
        excerpt for job in snapshot.jobs.values() for excerpt in job.excerpts
    )
    missing = {item.reference_id: item for item in snapshot.unavailable_references}
    for candidate in _citations(run):
        if len(missing) >= 500:
            break
        try:
            reference = _reference.validate_python(candidate, strict=True)
        except ValidationError:
            # Invalid inputs can contain private text and must never be echoed.
            continue
        if reference not in resolved and reference not in missing:
            missing[reference] = UnavailableReference(
                reference_id=reference, reason_code="not_in_snapshot"
            )
    return snapshot.model_copy(
        update={"unavailable_references": list(missing.values())}
    )
