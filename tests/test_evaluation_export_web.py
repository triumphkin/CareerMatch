import json
import sys

import pytest

from evals.run_eval import summarize
from scripts import export_web_evaluation as exporter
from scripts.export_web_evaluation import DATASET, SOURCE, export


@pytest.fixture
def sources(tmp_path):
    source = tmp_path / "summary.json"
    dataset = tmp_path / "dataset.json"
    source.write_bytes(SOURCE.read_bytes())
    dataset.write_bytes(DATASET.read_bytes())
    return source, dataset


def test_saved_measurements_and_missing_usage(sources):
    result = export(*sources)
    snapshot = result["snapshot"]
    assert snapshot["recorded_attempts"] == 21
    assert snapshot["completed_attempts"] == 20
    assert snapshot["partial_attempts"] == 1
    assert snapshot["held_out_attempts"] == 0
    metric = snapshot["metrics"]["multi_agent"]["cost_per_search_usd"]
    assert metric["value"] is None and metric["missing_reason"] == "incomplete_usage"
    claims = snapshot["metrics"]["multi_agent"]["unsupported_claim_rate"]
    assert (claims["value"], claims["numerator"], claims["denominator"]) == (None, 0, 0)
    assert claims["missing_reason"] == "pending_review"
    assert result["details"]["known_subtotals"]["multi_agent"]["cost_usd_per_run"] > 0


def test_complete_live_format_preserves_review_gate(sources):
    source, dataset = sources
    saved = json.loads(source.read_text())
    scenario = json.loads(dataset.read_text())[0]
    runs = [r for r in saved["runs"] if r["scenario_id"] == scenario["scenario_id"]]
    assert all(run["usage_complete"] for run in runs)
    # Exercise the complete live-report format using a saved development case.
    # This fixture is never used to generate the committed artifact.
    summary = summarize([scenario], runs, [])
    source.write_text(json.dumps(summary))
    dataset.write_text(json.dumps([scenario]))
    snapshot = export(source, dataset)["snapshot"]
    assert snapshot["complete"] and snapshot["is_live_run"]
    assert snapshot["expected_searches"] == snapshot["completed_attempts"] == 3
    assert snapshot["usage_complete"] and not snapshot["eligible_for_final_report"]
    assert not snapshot["gold_human_review_complete"]


def test_check_rejects_changed_source_hash_without_writing(
    sources, tmp_path, monkeypatch
):
    source, dataset = sources
    output = tmp_path / "evaluation.generated.json"
    monkeypatch.setattr(exporter, "OUTPUT", output)
    monkeypatch.setattr(exporter, "export", lambda: export(source, dataset))
    monkeypatch.setattr(sys, "argv", ["export_web_evaluation.py"])
    exporter.main()
    original = output.read_bytes()
    monkeypatch.setattr(sys, "argv", ["export_web_evaluation.py", "--check"])
    exporter.main()
    source.write_bytes(source.read_bytes() + b"\n")
    with pytest.raises(SystemExit, match="missing or stale"):
        exporter.main()
    assert output.read_bytes() == original


@pytest.mark.parametrize("mutation", ["mock", "mixed", "schema", "missing", "dataset"])
def test_rejects_untrustworthy_sources(sources, mutation):
    source, dataset = sources
    data = json.loads(source.read_text())
    if mutation == "mock":
        data["is_live_run"] = False
    elif mutation == "mixed":
        data["runs"][0]["used_mock_fallback"] = True
    elif mutation == "schema":
        data["schema_version"] = 99
    elif mutation == "missing":
        source.unlink()
    elif mutation == "dataset":
        dataset.write_text("[]")
    if source.exists():
        source.write_text(json.dumps(data))
    with pytest.raises((ValueError, FileNotFoundError)):
        export(source, dataset)


def test_arbitrary_text_is_excluded(sources):
    source, dataset = sources
    data = json.loads(source.read_text())
    data["runs"][0]["stop_reason"] = "SECRET_PRIVATE_PROMPT"
    data["scores"][0]["claim_review_document"] = "SECRET_PRIVATE_PROMPT"
    source.write_text(json.dumps(data))
    result = export(source, dataset)
    assert "SECRET_PRIVATE_PROMPT" not in json.dumps(result)
    assert not result["snapshot"]["gold_human_review_complete"]


def test_public_examples_match_saved_outcomes_and_hide_held_out(sources):
    source, dataset = sources
    saved = json.loads(source.read_text())
    scenarios = json.loads(dataset.read_text())
    before = (source.read_bytes(), dataset.read_bytes())
    details = export(source, dataset)["details"]
    for example in details["examples"]:
        scenario = next(
            s for s in scenarios if s["scenario_id"] == example["scenario_id"]
        )
        assert scenario["split"] == "dev"
        assert (
            example["constraints"]["max_required_yoe"]
            == scenario["preferences"]["hard_constraints"]["max_required_yoe"]
        )
        expected = {
            **scenario["expected"],
            **scenario["expected"]["variant_overrides"].get(example["variant"], {}),
        }
        assert example["expected"]["relevant_job_ids"] == expected["relevant_job_ids"]
        run = next(
            r
            for r in saved["runs"]
            if r["scenario_id"] == example["scenario_id"]
            and r["variant"] == example["variant"]
        )
        assert example["observed"]["shortlist"] == [
            job["job_id"] for job in run["shortlist"]
        ]
    diagnostic = details["failure_case"]
    assert diagnostic["stop_reason"] == "CostAccountingError"
    assert diagnostic["recorded_failures"][-1] == {
        "category": "http_error",
        "http_status": 503,
        "api_status": "UNAVAILABLE",
        "usage_available": False,
    }
    assert (source.read_bytes(), dataset.read_bytes()) == before


def test_absent_outputs_and_untrusted_diagnostics(sources):
    source, dataset = sources
    saved = json.loads(source.read_text())
    scenario_id = saved["runs"][0]["scenario_id"]
    saved["runs"] = [r for r in saved["runs"] if r["scenario_id"] != scenario_id]
    saved["scores"] = [s for s in saved["scores"] if s["scenario_id"] != scenario_id]
    saved["completed_searches"] = len(saved["runs"])
    saved["request_receipts"][-1]["failure"] = {
        "category": "SECRET_PRIVATE",
        "api_status": "SECRET_PRIVATE",
        "http_status": "SECRET_PRIVATE",
        "message": "SECRET_PRIVATE",
    }
    source.write_text(json.dumps(saved))
    result = export(source, dataset)
    examples = result["details"]["examples"]
    assert all(
        e["observed"] is None for e in examples if e["scenario_id"] == scenario_id
    )
    assert "SECRET_PRIVATE" not in json.dumps(result)
