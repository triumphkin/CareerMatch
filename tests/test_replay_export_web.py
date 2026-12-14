import json
import sys

import pytest

from scripts import export_web_replay as exporter


def test_illustrative_source_and_hashes_are_reproducible():
    before = exporter.SOURCE.read_bytes()
    manifest = exporter.build()
    assert manifest["mode"] == "illustrative"
    assert manifest["replay"]["result"]["provenance"]["used_mock_fallback"]
    assert len(manifest["source_sha256"]) == len(manifest["payload_sha256"]) == 64
    assert manifest == exporter.build()
    assert exporter.SOURCE.read_bytes() == before


@pytest.mark.parametrize("change", ["recorded", "missing", "personal", "event"])
def test_invalid_replay_cannot_be_published(tmp_path, change):
    source = json.loads(exporter.SOURCE.read_text())
    payload = source["payload"]
    if change == "recorded":
        payload["result"]["provenance"]["execution_mode"] = "recorded_real"
    elif change == "missing":
        payload["evidence"]["candidate_evidence"] = {}
    elif change == "personal":
        payload["contains_personal_data"] = True
    else:
        payload["events"][0]["run_id"] = "other_run"
    path = tmp_path / "source.json"
    path.write_text(json.dumps(source))
    with pytest.raises(ValueError):
        exporter.build(path)


def test_check_is_no_write_and_detects_stale_content(tmp_path, monkeypatch):
    output = tmp_path / "manifest.json"
    monkeypatch.setattr(exporter, "OUTPUT", output)
    monkeypatch.setattr(sys, "argv", ["export_web_replay.py"])
    exporter.main()
    before = output.read_bytes()
    monkeypatch.setattr(sys, "argv", ["export_web_replay.py", "--check"])
    exporter.main()
    assert output.read_bytes() == before
    output.write_text("{}")
    with pytest.raises(SystemExit, match="missing or stale"):
        exporter.main()
    assert output.read_text() == "{}"
