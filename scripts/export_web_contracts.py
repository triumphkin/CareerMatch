"""Export/check the planned F01 contracts without app startup, DB or providers."""

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.web.contracts import (
    CONTRACT_MODELS,
    CONTRACT_VERSION,
    ERROR_HTTP_STATUS,
    ERROR_MESSAGES,
    TASK_TO_LEGACY,
    TASK_TRANSITIONS,
    planned_routes,
)

OUTPUT = ROOT / "docs/frontend/web-contract.generated.json"


def build_contract() -> dict:
    definitions = {}
    roots = {}
    for model in CONTRACT_MODELS:
        schema = model.model_json_schema(ref_template="#/$defs/{model}")
        nested = schema.pop("$defs", {})
        for name, value in {**nested, model.__name__: schema}.items():
            if name in definitions and definitions[name] != value:
                raise ValueError("Conflicting contract schema definitions")
            definitions[name] = value
        roots[model.__name__] = {"$ref": f"#/$defs/{model.__name__}"}
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "contract_version": CONTRACT_VERSION,
        "status": "planned",
        "runtime_openapi_verified": False,
        "description": "Proposed web DTOs and route catalog; not registered FastAPI OpenAPI. Cross-field invariants are additionally enforced by Python validators.",
        "contracts": roots,
        "$defs": definitions,
        "routes": planned_routes(),
        "task_to_legacy": TASK_TO_LEGACY,
        "task_transitions": TASK_TRANSITIONS,
        "safe_error_messages": ERROR_MESSAGES,
        "error_http_status": ERROR_HTTP_STATUS,
    }


def render_contract() -> str:
    return (
        json.dumps(
            build_contract(),
            ensure_ascii=False,
            sort_keys=True,
            indent=2,
            allow_nan=False,
        )
        + "\n"
    )


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Fail on absent or stale artifact; never rewrite it",
    )
    args = parser.parse_args(argv)
    expected = render_contract()
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_text(encoding="utf-8") != expected:
            print(
                "Planned web contract is missing or stale. Run the exporter.",
                file=sys.stderr,
            )
            return 1
        print("Planned web contract is current; runtime OpenAPI remains unverified.")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(expected, encoding="utf-8")
        print("Exported planned web contract; no runtime routes were inspected.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
