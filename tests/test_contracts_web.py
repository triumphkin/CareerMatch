"""F01 contract-only tests: fictional data, no API/DB/provider execution.

Real execution flags in schema-boundary tests are hypothetical inputs, never
reported as live execution or written to evaluation artifacts.
"""

import hashlib
import json
import subprocess
import sys
from copy import deepcopy
from pathlib import Path

import pytest
from pydantic import BaseModel, ValidationError
from sqlalchemy.dialects import postgresql

from app.db.models import Base
from app.schemas import contracts as core
from app.web import contracts as web
from scripts import export_web_contracts as exporter

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests/fixtures/web"
MODELS = {model.__name__: model for model in web.CONTRACT_MODELS}
CASES = sorted(
    path for path in FIXTURES.glob("*.json") if path.name != "core_compatibility.json"
)


def payload(name):
    return json.loads((FIXTURES / f"{name}.json").read_text())["payload"]


@pytest.mark.parametrize("path", CASES, ids=lambda path: path.stem)
def test_fictional_fixtures_validate_and_round_trip(path):
    fixture = json.loads(path.read_text())
    assert fixture["fixture_only"] is True
    assert "No provider was called" in fixture["description"]
    model = MODELS[fixture["contract"]]
    instance = model.model_validate(fixture["payload"])
    # Partial patches distinguish omission from null/false/empty list.
    wire = instance.model_dump_json(exclude_unset=True)
    assert model.model_validate_json(wire) == instance


def test_every_transport_root_has_an_explicit_fixture():
    assert CASES, "Missing fixture files cannot pass vacuously"
    assert {json.loads(p.read_text())["contract"] for p in CASES} == set(MODELS)


def test_fictional_snapshot_hashes_and_exact_excerpts_match_sources():
    source = payload("evidence_snapshot")
    corpus_bytes = json.dumps(
        source["jobs"], sort_keys=True, ensure_ascii=False
    ).encode()
    assert source["corpus_sha256"] == hashlib.sha256(corpus_bytes).hexdigest()
    candidate_bytes = json.dumps(
        list(source["candidate_evidence"].values()), sort_keys=True, ensure_ascii=False
    ).encode()
    assert (
        source["candidate_content_sha256"]
        == hashlib.sha256(candidate_bytes).hexdigest()
    )
    for job in source["jobs"].values():
        text = "\n".join(job["excerpts"].values())
        assert job["content_sha256"] == hashlib.sha256(text.encode()).hexdigest()
    parsed = web.EvidenceSnapshot.model_validate(source)
    assert (
        parsed.jobs["job_001"].excerpts["job_001_ex_02"]
        == source["jobs"]["job_001"]["excerpts"]["job_001_ex_02"]
    )


def test_safe_error_status_catalog_covers_all_codes_and_browser_strips_tokens():
    assert set(web.ERROR_HTTP_STATUS) == set(web.ERROR_MESSAGES)
    for code, message in web.ERROR_MESSAGES.items():
        web.SafeError(code=code, message=message)
    for route in web.planned_routes():
        assert route["browser_response"] in MODELS
        if route["response"] == "SessionCreated":
            assert route["browser_response"] == "SessionView"
        if route["response"] == "DeletionReceipt":
            assert route["browser_response"] == "DeletionStatus"


def test_capabilities_require_provider_and_budget_even_when_extraction_gates_ready():
    caps = payload("capabilities")
    caps["extraction_readiness"] = dict.fromkeys(caps["extraction_readiness"], True)
    caps["fresh_extraction"] = {"available": True, "reason_code": None}
    with pytest.raises(ValidationError):
        web.Capabilities.model_validate(caps)
    caps["provider"] = {"available": True, "reason_code": None}
    with pytest.raises(ValidationError):
        web.Capabilities.model_validate(caps)
    caps["budget"] = {"available": True, "reason_code": None}
    web.Capabilities.model_validate(caps)


def test_profile_version_conflict_requires_correct_version_detail():
    code = "profile_version_conflict"
    response = {
        "error": {"code": code, "message": web.ERROR_MESSAGES[code]},
        "request_id": "req_fixture",
        "current_profile_version": 2,
    }
    web.ErrorResponse.model_validate(response)
    response["current_preference_version"] = 2
    with pytest.raises(ValidationError):
        web.ErrorResponse.model_validate(response)


def test_legacy_models_enums_and_database_fields_are_unchanged():
    frozen = json.loads((FIXTURES / "core_compatibility.json").read_text())
    actual = {
        name: cls.model_json_schema()
        for name, cls in vars(core).items()
        if isinstance(cls, type) and issubclass(cls, BaseModel) and cls is not BaseModel
    }
    assert actual == frozen["core_models"]
    tables = {
        table.name: {
            column.name: {
                "type": str(column.type.compile(dialect=postgresql.dialect())),
                "nullable": column.nullable,
                "primary_key": column.primary_key,
            }
            for column in table.columns
        }
        for table in Base.metadata.tables.values()
    }
    assert tables == frozen["tables"]
    assert len(tables) == 8


def test_web_evidence_preferences_and_result_items_map_to_legacy():
    profile = web.ProfileView.model_validate(payload("confirmed_profile"))
    for evidence in profile.evidence:
        assert (
            core.EvidenceRecord.model_validate(evidence.model_dump()).model_dump(
                mode="json"
            )
            == evidence.model_dump()
        )
    assert (
        core.PreferenceState.model_validate(profile.preferences.model_dump()).profile_id
        == profile.profile_id
    )
    result = web.SearchResult.model_validate(payload("pass_unknown_reject"))
    for job in result.shortlist + result.needs_review_list:
        core.JobMatchAssessment.model_validate(job.model_dump())
    for job in result.rejected_counterfactuals:
        core.RejectedJobCounterfactual.model_validate(job.model_dump())
    # Stricter web controls do not silently change legacy empty-allowlist contracts.
    core.HardConstraints(allowed_work_modes=[], allowed_cities=[])
    with pytest.raises(ValidationError):
        web.HardConstraints(allowed_work_modes=[], allowed_cities=[])


@pytest.mark.parametrize("path", CASES, ids=lambda path: path.stem)
def test_unknown_top_level_fields_are_rejected(path):
    case = json.loads(path.read_text())
    case["payload"]["unexpected_transport_field"] = "not accepted"
    with pytest.raises(ValidationError):
        MODELS[case["contract"]].model_validate(case["payload"])


@pytest.mark.parametrize(
    "field",
    [
        "raw_resume_text",
        "query",
        "prompt",
        "chain_of_thought",
        "provider_exception",
        "source_excerpt",
        "session_token",
    ],
)
@pytest.mark.parametrize("level", ["event", "summary", "gate"])
def test_event_privacy_allowlist_is_recursive(field, level):
    event = payload("event")
    if level == "event":
        target = event
    elif level == "summary":
        target = event["summary"]
    else:
        event["summary"]["gate_outcomes"] = [
            {"job_id": "job_001", "field": "student_eligibility", "result": "unknown"}
        ]
        target = event["summary"]["gate_outcomes"][0]
    target[field] = "PRIVATE_SENTINEL"
    with pytest.raises(ValidationError) as caught:
        web.ProgressEvent.model_validate(event)
    assert "PRIVATE_SENTINEL" not in str(caught.value)


@pytest.mark.parametrize(
    "field,value",
    [
        ("task_id", "../../private"),
        ("run_id", ""),
        ("status", "success"),
        ("legacy_status", "cancelled"),
        ("active_stage", "made_up_stage"),
        ("last_event_seq", True),
        ("profile_version", 0),
        ("poll_after_ms", 0),
        ("created_at", "2026-12-10T10:00:00"),
        ("created_at", "2026-99-10T10:00:00Z"),
    ],
)
def test_bad_task_identifiers_enums_and_scalar_types(field, value):
    task = payload("queued_task")
    task[field] = value
    with pytest.raises(ValidationError):
        web.SearchTask.model_validate(task)


@pytest.mark.parametrize(
    "changes",
    [
        {"status": "completed"},
        {"finished_at": "2026-12-10T10:00:02Z"},
        {"started_at": "2026-12-10T10:00:01Z"},
        {"active_stage": None},
        {"cancellation_requested": True},
        {"poll_after_ms": None},
        {
            "error": {
                "code": "internal_error",
                "message": web.ERROR_MESSAGES["internal_error"],
            }
        },
    ],
)
def test_queued_task_cannot_claim_contradictory_execution(changes):
    with pytest.raises(ValidationError):
        web.SearchTask.model_validate({**payload("queued_task"), **changes})


@pytest.mark.parametrize(
    "status",
    [
        "running",
        "cancelling",
        "completed",
        "partial",
        "failed",
        "timed_out",
        "cancelled",
    ],
)
def test_task_terminal_mapping_and_cancellation_race(status):
    task = payload("running_task")
    task.update(status=status, legacy_status=web.TASK_TO_LEGACY[status])
    task["cancellation_requested"] = status in {
        "cancelling",
        "cancelled",
        "completed",
        "partial",
    }
    if status in web.TERMINAL_TASKS:
        task.update(
            active_stage=None, finished_at="2026-12-10T10:00:02Z", poll_after_ms=None
        )
    if status in {"failed", "timed_out"}:
        code = "deadline_exceeded" if status == "timed_out" else "worker_interrupted"
        task["error"] = {"code": code, "message": web.ERROR_MESSAGES[code]}
    assert (
        web.SearchTask.model_validate(task).legacy_status == web.TASK_TO_LEGACY[status]
    )
    if status in web.TERMINAL_TASKS:
        assert web.TASK_TRANSITIONS[status] == ()
        task["poll_after_ms"] = 1000
        with pytest.raises(ValidationError):
            web.SearchTask.model_validate(task)


def test_interrupted_task_cannot_silently_reopen_or_claim_complete_usage():
    task = payload("interrupted_task")
    assert task["error"]["code"] == "worker_interrupted"
    task["status"] = "running"
    with pytest.raises(ValidationError):
        web.SearchTask.model_validate(task)
    result = payload("partial_result")
    result["total_tokens"] = 0
    with pytest.raises(ValidationError):
        web.SearchResult.model_validate(result)


@pytest.mark.parametrize(
    "field,value",
    [
        ("evidence_id", "ev_"),
        ("evidence_id", "job_001"),
        ("source_id", "resume_page_000"),
        ("source_id", "https://unverified.invalid"),
        ("verification_status", "verified"),
        ("source_type", "github_verified"),
    ],
)
def test_evidence_identifiers_and_provenance_are_strict(field, value):
    record = payload("sample_profile")["evidence"][0]
    record[field] = value
    with pytest.raises(ValidationError):
        web.EvidenceRecord.model_validate(record)


def test_self_reported_skill_cannot_become_project_backed():
    record = payload("sample_profile")["evidence"][1]
    assert (
        web.EvidenceRecord.model_validate(record).verification_status == "self_reported"
    )
    record["verification_status"] = "project_backed"
    with pytest.raises(ValidationError):
        web.EvidenceRecord.model_validate(record)


@pytest.mark.parametrize(
    "value", ["job_000", "job_01", "job_0001", "job_xxx", "job_001<script>"]
)
def test_job_ids_follow_existing_canonical_pattern(value):
    job = payload("pass_unknown_reject")["shortlist"][0]
    job["job_id"] = value
    with pytest.raises(ValidationError):
        web.JobAssessment.model_validate(job)


@pytest.mark.parametrize(
    "value", ["job_001_ex_00", "job_001_ex_1", "job_002_ex_02", "ev_001"]
)
def test_job_citations_have_valid_ids_and_correct_job_scope(value):
    job = payload("pass_unknown_reject")["shortlist"][0]
    job["supported_matches"][0]["job_excerpt_ids"] = [value]
    with pytest.raises(ValidationError):
        web.JobAssessment.model_validate(job)


def test_missing_citation_remains_unavailable_not_substituted():
    replay = web.Replay.model_validate(payload("missing_citation"))
    missing = replay.result.shortlist[0].supported_matches[0].job_excerpt_ids[0]
    assert missing == "job_001_ex_99"
    assert missing not in replay.evidence.jobs["job_001"].excerpts
    assert replay.evidence.unavailable_references[0].reference_id == missing
    bad = payload("missing_citation")
    bad["evidence"]["unavailable_references"] = []
    with pytest.raises(ValidationError):
        web.Replay.model_validate(bad)


@pytest.mark.parametrize(
    "fault",
    [
        "map_key",
        "profile",
        "job_key",
        "excerpt_job",
        "available_marked_missing",
        "historical_version",
    ],
)
def test_pinned_evidence_identity_cannot_drift(fault):
    replay = payload("illustrative_replay")
    evidence = replay["evidence"]
    key = next(iter(evidence["candidate_evidence"]))
    if fault == "map_key":
        evidence["candidate_evidence"][key]["evidence_id"] = "ev_wrong"
    elif fault == "profile":
        evidence["candidate_evidence"][key]["profile_id"] = "other_profile"
    elif fault == "job_key":
        evidence["jobs"]["job_001"]["job_id"] = "job_002"
    elif fault == "excerpt_job":
        evidence["jobs"]["job_001"]["excerpts"]["job_002_ex_01"] = "Wrong source"
    elif fault == "available_marked_missing":
        evidence["unavailable_references"] = [
            {"reference_id": key, "reason_code": "not_in_snapshot"}
        ]
    else:
        evidence["profile_version"] += 1
    with pytest.raises(ValidationError):
        web.Replay.model_validate(replay)


@pytest.mark.parametrize("gate", ["fail", "unknown"])
def test_accepted_match_cannot_override_deterministic_gate(gate):
    result = payload("pass_unknown_reject")
    result["shortlist"][0]["constraint_checks"][0]["result"] = gate
    with pytest.raises(ValidationError):
        web.SearchResult.model_validate(result)


def test_result_empty_review_partial_and_failure_are_distinct():
    empty = web.SearchResult.model_validate(payload("empty_result"))
    review = web.SearchResult.model_validate(payload("review_only"))
    partial = web.SearchResult.model_validate(payload("partial_result"))
    failed = web.SearchResult.model_validate(payload("failed_result"))
    assert (
        empty.status == "completed"
        and not empty.shortlist
        and not empty.needs_review_list
    )
    assert review.status == "completed" and review.needs_review_list
    assert (
        partial.status == "partial"
        and partial.shortlist
        and partial.total_tokens is None
    )
    assert (
        failed.status == "failed"
        and not failed.shortlist
        and failed.estimated_cost_usd is None
    )


@pytest.mark.parametrize(
    "fault",
    [
        "duplicate",
        "out_of_order",
        "before_cursor",
        "wrong_cursor",
        "wrong_task",
        "wrong_run",
        "too_many",
        "empty_more",
    ],
)
def test_bounded_event_pagination_and_deduplication(fault):
    page = payload("events_with_gap")
    if fault == "duplicate":
        page["events"].append(deepcopy(page["events"][-1]))
    elif fault == "out_of_order":
        page["events"].reverse()
    elif fault == "before_cursor":
        page["after_seq"] = 1
    elif fault == "wrong_cursor":
        page["next_after_seq"] = 100
    elif fault == "wrong_task":
        page["events"][0]["task_id"] = "another_task"
    elif fault == "wrong_run":
        page["events"][0]["run_id"] = "another_run"
    elif fault == "too_many":
        page["events"] = [dict(page["events"][0], seq=i) for i in range(1, 102)]
        page["next_after_seq"] = 101
    else:
        page.update(events=[], next_after_seq=0, has_more=True)
    with pytest.raises(ValidationError):
        web.EventPage.model_validate(page)


@pytest.mark.parametrize(
    "field,value",
    [
        ("kind", "pretend_progress"),
        ("stage", "queued"),
        ("attempt", 2),
        ("contract_version", True),
    ],
)
def test_progress_event_stage_and_enum_consistency(field, value):
    event = payload("events_with_gap")["events"][1]
    event[field] = value
    with pytest.raises(ValidationError):
        web.ProgressEvent.model_validate(event)


def test_safe_error_rejects_provider_text_and_arbitrary_field_names():
    error = payload("version_conflict")
    error["error"]["message"] = "PRIVATE_PROVIDER_EXCEPTION_SENTINEL"
    with pytest.raises(ValidationError) as caught:
        web.ErrorResponse.model_validate(error)
    assert "PRIVATE_PROVIDER_EXCEPTION_SENTINEL" not in str(caught.value)
    error = payload("version_conflict")
    error["error"]["field_errors"] = {"raw_resume_body": ["invalid"]}
    with pytest.raises(ValidationError):
        web.ErrorResponse.model_validate(error)
    error = payload("version_conflict")
    del error["current_preference_version"]
    with pytest.raises(ValidationError):
        web.ErrorResponse.model_validate(error)


@pytest.mark.parametrize(
    "fault",
    [
        "live_listings",
        "ungated_extraction",
        "ungated_execution",
        "wrong_limit",
        "duplicate_city",
    ],
)
def test_capabilities_cannot_advertise_unavailable_work(fault):
    caps = payload("capabilities")
    if fault == "live_listings":
        caps["sources"][1].update(available=True, reason_code=None)
    elif fault == "ungated_extraction":
        caps["fresh_extraction"] = {"available": True, "reason_code": None}
    elif fault == "ungated_execution":
        caps["fresh_execution"] = {"available": True, "reason_code": None}
    elif fault == "wrong_limit":
        caps["upload_limits"]["max_pdf_bytes"] = 8 * 1024 * 1024
    else:
        caps["supported_cities"][1] = caps["supported_cities"][0]
    with pytest.raises(ValidationError):
        web.Capabilities.model_validate(caps)


@pytest.mark.parametrize(
    "changes",
    [
        {"source_mode": "live_listings"},
        {"system_variant": "agentic"},
        {"timeout_seconds": True},
        {"timeout_seconds": 121.0},
        {"expected_preference_version": 0},
        {"user_query": "   "},
    ],
)
def test_search_admission_input_bounds(changes):
    with pytest.raises(ValidationError):
        web.SearchTaskInput.model_validate({**payload("search_input"), **changes})


def test_preference_patch_retains_false_and_empty_arrays_and_requires_version():
    patch = web.PreferencePatch.model_validate(payload("preference_patch"))
    assert (
        patch.model_dump(exclude_unset=True)["soft_preferences"]["prefer_startup"]
        is False
    )
    value = {
        "expected_version": 1,
        "reason": "Clear soft skills",
        "soft_preferences": {"preferred_skills": []},
    }
    assert (
        web.PreferencePatch.model_validate(value).soft_preferences.preferred_skills
        == []
    )
    for invalid in [
        {"reason": "Missing version", "soft_preferences": {"prefer_startup": True}},
        {"expected_version": 1, "reason": "Empty", "soft_preferences": {}},
        {
            "expected_version": 1,
            "reason": "Null",
            "soft_preferences": {"target_roles": None},
        },
        {
            "expected_version": 1,
            "reason": "Unknown field",
            "hard_constraints": {"salary": 10},
        },
    ]:
        with pytest.raises(ValidationError):
            web.PreferencePatch.model_validate(invalid)


def test_confirmation_selection_semantics_and_duplicates():
    value = payload("confirmation")
    for ids in [None, []]:
        value["confirmed_evidence_ids"] = ids
        assert web.ConfirmInput.model_validate(value).confirmed_evidence_ids == ids
    value["confirmed_evidence_ids"] = ["ev_001", "ev_001"]
    with pytest.raises(ValidationError):
        web.ConfirmInput.model_validate(value)


@pytest.mark.parametrize(
    "fault", ["mode_empty", "city_empty", "unsupported_city", "nan_experience"]
)
def test_web_preferences_expose_actual_geographic_scope(fault):
    hard = payload("preferences")["hard_constraints"]
    if fault == "mode_empty":
        hard["allowed_work_modes"] = []
    elif fault == "city_empty":
        hard["allowed_work_modes"] = ["hybrid"]
    elif fault == "unsupported_city":
        hard["allowed_cities"] = ["Anywhere"]
    else:
        hard["max_required_yoe"] = float("nan")
    with pytest.raises(ValidationError):
        web.HardConstraints.model_validate(hard)


def test_source_and_execution_labels_cannot_collapse_to_live():
    provenance = payload("empty_result")["provenance"]
    for key in ["source_mode", "execution_mode"]:
        with pytest.raises(ValidationError):
            web.Provenance.model_validate({**provenance, key: "live"})
    with pytest.raises(ValidationError):
        web.Provenance.model_validate({**provenance, "execution_mode": "fresh_real"})
    # Hypothetical schema input only; this is not a live provider invocation.
    fresh = {
        **provenance,
        "execution_mode": "fresh_real",
        "used_mock_fallback": False,
        "model_ids": ["fictional-model"],
    }
    web.Provenance.model_validate(fresh)
    with pytest.raises(ValidationError):
        web.Provenance.model_validate({**fresh, "execution_mode": "recorded_real"})
    recorded = {
        **fresh,
        "execution_mode": "recorded_real",
        "recording_id": "recording_fixture",
        "recorded_at": "2026-12-10T10:00:00Z",
    }
    web.Provenance.model_validate(recorded)
    with pytest.raises(ValidationError):
        web.Provenance.model_validate({**recorded, "used_mock_fallback": True})


@pytest.mark.parametrize(
    "fault",
    ["undrained", "no_time", "polling_terminal", "private_field", "wrong_expiry"],
)
def test_deletion_confirmation_and_receipt_have_no_private_resource_access(fault):
    deleted = payload("deletion_complete")
    if fault == "undrained":
        deleted["work_drained"] = False
    elif fault == "no_time":
        deleted["deleted_at"] = None
    elif fault == "polling_terminal":
        deleted["poll_after_ms"] = 1000
    elif fault == "private_field":
        deleted["profile_id"] = "private_profile"
    else:
        deleted["expires_at"] = "2026-12-09T00:00:00Z"
    with pytest.raises(ValidationError):
        web.DeletionStatus.model_validate(deleted)
    receipt = payload("deletion_receipt_gateway_only")
    with pytest.raises(ValidationError):
        web.SessionCreated.model_validate(receipt)


def test_indeterminate_extraction_cannot_retry_or_claim_success():
    operation = payload("extraction_indeterminate")
    for changes in [
        {"retry_allowed": True},
        {"profile_id": "profile_new"},
        {"error": None},
        {"poll_after_ms": 1000},
    ]:
        with pytest.raises(ValidationError):
            web.ExtractionOperation.model_validate({**operation, **changes})


@pytest.mark.parametrize("value", [float("nan"), float("inf"), -float("inf"), -1.0])
def test_nonfinite_or_negative_measurements_rejected(value):
    result = payload("empty_result")
    result["latency_ms"] = value
    with pytest.raises(ValidationError):
        web.SearchResult.model_validate(result)
    metric = {
        "value": value,
        "numerator": None,
        "denominator": None,
        "sample_size": 1,
        "unit": "milliseconds",
        "missing_reason": None,
    }
    with pytest.raises(ValidationError):
        web.Metric.model_validate(metric)


@pytest.mark.parametrize(
    "changes",
    [
        {"complete": True},
        {"eligible_for_final_report": True},
        {"used_mock_fallback": True},
        {"is_live_run": False},
        {"is_live_run": 1},
        {"recorded_attempts": 97},
        {"completed_attempts": 1},
        {"held_out_attempts": 1},
    ],
)
def test_provisional_evaluation_cannot_be_promoted_to_final(changes):
    with pytest.raises(ValidationError):
        web.EvaluationSnapshot.model_validate(
            {**payload("evaluation_shape_only"), **changes}
        )


def test_missing_metrics_are_not_zero_and_ratios_keep_denominators():
    metric = payload("evaluation_shape_only")["metrics"]["multi_agent"][
        "unsupported_claim_rate"
    ]
    assert web.Metric.model_validate(metric).value is None
    with pytest.raises(ValidationError):
        web.Metric.model_validate({**metric, "value": 0.0, "missing_reason": None})
    measured = {
        **metric,
        "value": 0.5,
        "numerator": 1,
        "denominator": 2,
        "sample_size": 2,
        "missing_reason": None,
    }
    web.Metric.model_validate(measured)
    with pytest.raises(ValidationError):
        web.Metric.model_validate({**measured, "value": 0.8})


def test_long_unicode_and_markup_remain_inert_unmodified_data():
    value = payload("text_input")
    model = web.ProfileTextInput.model_validate(value)
    assert len(model.raw_text) > 2000
    assert (
        "<script>" in model.raw_text
        and "世界" in model.raw_text
        and "e\u0301" in model.raw_text
    )
    assert model.raw_text == value["raw_text"]
    # Contract parsing does not execute, sanitize into new evidence, or evaluate HTML.
    assert json.loads(model.model_dump_json())["raw_text"] == value["raw_text"]


def test_planned_catalog_is_complete_and_every_model_resolves():
    routes = web.planned_routes()
    assert len(routes) == 20
    assert len({(r["method"], r["path"]) for r in routes}) == 20
    for route in routes:
        assert route["status"] == "planned" and route["response"] in MODELS
        if route["request"]:
            assert set(route["request"].split("|")) <= set(MODELS)
        if route["method"] in {"POST", "PATCH", "DELETE"} and not route[
            "path"
        ].endswith("/sessions"):
            assert route["idempotency_key_required"] is True
    deletion = next(r for r in routes if r["path"].endswith("/session/deletion"))
    assert deletion["authority"] == "deletion_receipt"
    assert deletion["success_statuses"] == [200, 202]


def test_export_is_deterministic_and_all_references_resolve():
    rendered = exporter.render_contract()
    assert rendered == exporter.render_contract()
    assert exporter.OUTPUT.read_text() == rendered
    data = json.loads(rendered)
    assert data["status"] == "planned" and data["runtime_openapi_verified"] is False
    for schema in data["$defs"].values():
        assert schema.get("additionalProperties") is False

    def inspect(value):
        if isinstance(value, dict):
            if "$ref" in value:
                assert value["$ref"].startswith("#/$defs/")
                assert value["$ref"].removeprefix("#/$defs/") in data["$defs"]
            for child in value.values():
                inspect(child)
        elif isinstance(value, list):
            for child in value:
                inspect(child)

    inspect(data)


def test_export_check_fails_for_missing_or_stale_file_without_rewriting(
    tmp_path, monkeypatch
):
    target = tmp_path / "contract.json"
    monkeypatch.setattr(exporter, "OUTPUT", target)
    assert exporter.main(["--check"]) == 1
    assert not target.exists()
    target.write_text("stale\n")
    assert exporter.main(["--check"]) == 1
    assert target.read_text() == "stale\n"
    assert exporter.main([]) == 0
    assert exporter.main(["--check"]) == 0


def test_contract_import_and_export_do_not_boot_app_or_provider():
    code = (
        "import sys; from scripts.export_web_contracts import render_contract; "
        "render_contract(); "
        "assert not {'app.main','app.config','app.db.session','app.services.llm_client'} & set(sys.modules)"
    )
    result = subprocess.run(
        [sys.executable, "-c", code],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, (
        "Contract import must be independent of app/DB/provider initialization"
    )
