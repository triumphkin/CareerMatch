"""Publish an explicitly illustrative fictional example without executing a provider."""

import argparse
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.web.contracts import Replay

SOURCE = ROOT / "tests/fixtures/web/illustrative_replay.json"
OUTPUT = ROOT / "frontend/src/content/replays/manifest.generated.json"


def build(source=SOURCE):
    raw = source.read_bytes()
    wrapper = json.loads(raw)
    replay = Replay.model_validate(wrapper["payload"])
    # This source is an authored transport example, never a real recording.
    if replay.result.provenance.execution_mode != "illustrative":
        raise ValueError(
            "The fictional fixture exporter only accepts illustrative mode"
        )
    available = set(replay.evidence.candidate_evidence) | {
        ref for job in replay.evidence.jobs.values() for ref in job.excerpts
    }
    cited = {
        ref
        for job in replay.result.shortlist + replay.result.needs_review_list
        for claim in job.supported_matches
        for ref in claim.candidate_evidence_ids + claim.job_excerpt_ids
    }
    if not cited <= available:
        raise ValueError("Illustrative example requires all supported-match sources")
    payload = replay.model_dump(mode="json")
    encoded = json.dumps(
        payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False
    ).encode()
    return {
        "version": 1,
        "source_sha256": hashlib.sha256(raw).hexdigest(),
        "payload_sha256": hashlib.sha256(encoded).hexdigest(),
        "mode": "illustrative",
        "label": "Illustrative walkthrough · Synthetic listings",
        "origin": "Authored fictional F01 transport example. No provider execution was recorded.",
        "replay": payload,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = json.dumps(build(), indent=2, ensure_ascii=False, allow_nan=False) + "\n"
    if args.check:
        if not OUTPUT.exists() or OUTPUT.read_text() != content:
            raise SystemExit("Replay artifact is missing or stale")
    else:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(content)


if __name__ == "__main__":
    main()
