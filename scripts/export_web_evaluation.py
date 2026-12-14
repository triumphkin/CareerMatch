"""Export the recorded evaluation using an explicit public-field allowlist."""

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.web.contracts import EvaluationSnapshot, HardConstraints

SOURCE = ROOT / "evals/results_summary.json"
DATASET = ROOT / "evals/scenarios_30.json"
OUTPUT = ROOT / "frontend/src/content/evaluation.generated.json"
VARIANTS = ("retrieval_only", "single_agent", "multi_agent")
RATIOS = {
    "relevant_at_5": "relevant_at_5_normal",
    "returned_precision": "returned_precision",
    "hard_constraint_violation_rate": "hard_constraint_violation_rate",
    "unsupported_claim_rate": "unsupported_claim_rate",
    "unknown_handling_accuracy": "unknown_handling_accuracy",
    "memory_correctness": "memory_correctness",
    "abstention_accuracy": "abstention_accuracy",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def export(source_path=SOURCE, dataset_path=DATASET):
    raw = source_path.read_bytes()
    dataset_raw = dataset_path.read_bytes()
    data = json.loads(raw)
    scenarios = json.loads(dataset_raw)
    if data.get("schema_version") != 1 or not isinstance(scenarios, list):
        raise ValueError("Unsupported evaluation schema")
    canonical = json.dumps(
        scenarios, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()
    if digest(canonical) != data["dataset_sha256"]:
        raise ValueError("Dataset hash mismatch")
    runs, scores = data["runs"], data["scores"]
    if (
        not data["is_live_run"]
        or data["cost_accounting"]["used_mock_fallback"] is not False
    ):
        raise ValueError("Evaluation must use real measurements")
    if any(run.get("used_mock_fallback") is not False for run in runs):
        raise ValueError("Mock or ambiguous run")
    if any(
        receipt.get("usage") and receipt["usage"].get("used_mock_fallback") is not False
        for receipt in data["request_receipts"]
    ):
        raise ValueError("Mock or ambiguous receipt")
    if len(runs) != data["completed_searches"] or len(scores) != len(runs):
        raise ValueError("Incomplete run records")
    keys = lambda rows: [(r["scenario_id"], r["variant"], r["phase"]) for r in rows]
    if len(set(keys(runs))) != len(runs) or set(keys(runs)) != set(keys(scores)):
        raise ValueError("Duplicate or mismatched records")
    by_scenario = {s["scenario_id"]: s for s in scenarios}
    if len(by_scenario) != len(scenarios) or any(
        r["scenario_id"] not in by_scenario or r["variant"] not in VARIANTS
        for r in runs
    ):
        raise ValueError("Unknown scenario or variant")
    if any(s["split"] != by_scenario[s["scenario_id"]]["split"] for s in scores):
        raise ValueError("Scenario split mismatch")
    statuses = Counter(r["status"] for r in runs)
    if set(statuses) - {"completed", "partial", "failed"}:
        raise ValueError("Unknown run status")
    metrics = {}
    for variant in VARIANTS:
        measured = data["metrics"][variant]["all"]
        result = {}
        for target, name in RATIOS.items():
            item = measured[name]
            denominator = item["denominator"]
            result[target] = {
                "value": item["value"],
                "numerator": item["numerator"],
                "denominator": denominator,
                "sample_size": denominator,
                "unit": "ratio",
                "missing_reason": None
                if item["value"] is not None
                else (
                    "pending_review"
                    if target == "unsupported_claim_rate"
                    else "no_coverage"
                ),
            }
        latency = measured["latency_ms"]
        for target, name in (
            ("latency_median_ms", "median"),
            ("latency_p95_ms", "p95"),
        ):
            value = latency[name]
            result[target] = {
                "value": value,
                "numerator": None,
                "denominator": None,
                "sample_size": latency["sample_count"],
                "unit": "milliseconds",
                "missing_reason": None if value is not None else "no_coverage",
            }
        for target, name, unit in (
            ("tokens_per_search", "tokens_per_run", "tokens"),
            ("cost_per_search_usd", "cost_usd_per_run", "usd"),
        ):
            item = measured[name]
            result[target] = {
                "value": item["value"],
                "numerator": None,
                "denominator": None,
                "sample_size": item["denominator"],
                "unit": unit,
                "missing_reason": None
                if item["value"] is not None
                else ("incomplete_usage" if item["denominator"] else "no_coverage"),
            }
        metrics[variant] = result
    snapshot = EvaluationSnapshot.model_validate(
        {
            "generated_at": data["created_at"],
            "source_sha256": digest(raw),
            "dataset_sha256": data["dataset_sha256"],
            "execution_dataset_sha256": data["execution_dataset_sha256"],
            "configuration_sha256": None,
            "model_ids": data["model_ids"],
            "is_live_run": True,
            "used_mock_fallback": False,
            "complete": data["complete"],
            "eligible_for_final_report": data["eligible_for_final_report"],
            "gold_human_review_complete": data["gold_human_review_complete"],
            "claim_review_complete": all(s["claim_review_complete"] for s in scores)
            and bool(scores),
            "usage_complete": data["cost_accounting"]["usage_complete"],
            "expected_searches": data["expected_searches"],
            "recorded_attempts": len(runs),
            "completed_attempts": statuses["completed"],
            "partial_attempts": statuses["partial"],
            "failed_attempts": statuses["failed"],
            "held_out_attempts": sum(s["split"] == "held_out" for s in scores),
            "metrics": metrics,
        }
    ).model_dump(mode="json")
    runs_by_key = dict(zip(keys(runs), runs, strict=True))
    extra = {
        "dataset_file_sha256": digest(dataset_raw),
        "expected_final_cases": data["expected_final_cases"],
        "recorded_final_cases": sum(r["phase"] == "final" for r in runs),
        "recorded_memory_phases": sum(r["phase"] != "final" for r in runs),
        "split_attempts": dict(Counter(s["split"] for s in scores)),
        "split_scenarios": dict(Counter(s["split"] for s in scenarios)),
        "claim_review_coverage": {v: measured_coverage(data, v) for v in VARIANTS},
        "known_subtotals": {
            v: {
                key: data["metrics"][v]["all"][key].get("known_subtotal")
                for key in ("cost_usd_per_run", "tokens_per_run")
            }
            for v in VARIANTS
        },
        "examples": public_examples(scenarios, runs_by_key, scores),
        "failure_case": public_failure(data),
        "caveats": [
            "Provisional results with pending human review.",
            "A saved run may be partial. Unmeasured values are not zero.",
            "Configuration identity was not recorded in the source.",
        ],
    }
    return {"snapshot": snapshot, "details": extra}


def public_examples(scenarios, runs_by_key, scores):
    """Publish six development cases, including absent runs explicitly."""
    score_map = {(s["scenario_id"], s["variant"], s["phase"]): s for s in scores}
    examples = []
    for scenario in [s for s in scenarios if s["split"] == "dev"][:6]:
        scenario_id = scenario["scenario_id"]
        if not re.fullmatch(r"sc_[0-9]{3}", scenario_id):
            raise ValueError("Invalid public scenario ID")
        constraints = HardConstraints.model_validate(
            scenario["preferences"]["hard_constraints"]
        ).model_dump(mode="json")
        # Exclusion text is unnecessary for this overview. Publish its count.
        constraints["excluded_keyword_count"] = len(
            constraints.pop("excluded_keywords")
        )
        for variant in VARIANTS:
            expected = {
                **scenario["expected"],
                **scenario["expected"].get("variant_overrides", {}).get(variant, {}),
            }
            key = (scenario_id, variant, "final")
            run, score = runs_by_key.get(key), score_map.get(key)
            statuses = expected["run_statuses"]
            if set(statuses) - {"completed", "partial", "failed"}:
                raise ValueError("Invalid expected statuses")
            outcome = None
            if run is not None:
                outcome = {
                    "status": run["status"],
                    "shortlist": public_job_ids(run["shortlist"]),
                    "needs_review": public_job_ids(run["needs_review_list"]),
                    "rejected": public_job_ids(run["rejected_counterfactuals"]),
                    "checks_passed": sum(
                        value is True for value in score["checks"].values()
                    ),
                    "checks_total": len(score["checks"]),
                }
            examples.append(
                {
                    "scenario_id": scenario_id,
                    "variant": variant,
                    "phase": "final",
                    "constraints": constraints,
                    "expected": {
                        "statuses": statuses,
                        "relevant_job_ids": public_job_ids(
                            expected["relevant_job_ids"]
                        ),
                        "required_review_job_ids": public_job_ids(
                            expected["required_review_job_ids"]
                        ),
                    },
                    "observed": outcome,
                    "claim_review_complete": score["claim_review_complete"]
                    if score
                    else False,
                    "gold_review_complete": scenario["review"]["status"]
                    != "pending_human_review"
                    and bool(scenario["review"].get("reviewer"))
                    and bool(scenario["review"].get("reviewed_at")),
                }
            )
    return examples


def public_job_ids(items):
    ids = [item["job_id"] if isinstance(item, dict) else item for item in items]
    if any(
        not isinstance(value, str) or not re.fullmatch(r"job_[0-9]{3,}", value)
        for value in ids
    ):
        raise ValueError("Invalid public job ID")
    return ids


def public_failure(data):
    failures = []
    for receipt in data["request_receipts"]:
        failure = receipt.get("failure")
        if not failure:
            continue
        category = failure.get("category")
        status = failure.get("http_status")
        api_status = failure.get("api_status")
        failures.append(
            {
                "category": category
                if category in {"http_error", "connection_error", "timeout"}
                else "unavailable",
                "http_status": status
                if type(status) is int and 100 <= status <= 599
                else None,
                "api_status": api_status
                if api_status
                in {
                    "UNAVAILABLE",
                    "RESOURCE_EXHAUSTED",
                    "INVALID_ARGUMENT",
                    "PERMISSION_DENIED",
                    "UNAUTHENTICATED",
                    "DEADLINE_EXCEEDED",
                }
                else None,
                "usage_available": receipt.get("usage") is not None,
            }
        )
    return {
        "recorded_failures": failures,
        "stop_reason": "CostAccountingError"
        if data.get("stop_reason") == "CostAccountingError"
        else None,
        "application_repair": "Failure accounting preserves safe provider diagnostics and unsettled reservations.",
        "provider_availability": "Provider availability requires separate verification.",
    }


def measured_coverage(data, variant):
    item = data["metrics"][variant]["all"]["claim_review_coverage"]
    return {key: item[key] for key in ("numerator", "denominator", "value")}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = json.dumps(export(), indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_text() != content:
            raise SystemExit("Evaluation export missing or stale")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(content)


if __name__ == "__main__":
    main()
