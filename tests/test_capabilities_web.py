"""F06 capability and preview contracts without a DB or provider."""

from types import SimpleNamespace

import pytest

from app.services.ingestion import _CITIES
from app.services.web_capabilities import capabilities
from app.services.web_profiles import extraction_preview
from app.web.contracts import WEB_MAX_PDF_BYTES, WEB_MAX_REQUEST_BYTES


def test_capabilities_match_normalizer_and_keep_admission_disabled():
    caps = capabilities()
    assert caps.supported_cities == list(_CITIES)
    assert caps.upload_limits.max_pdf_bytes == WEB_MAX_PDF_BYTES
    assert caps.upload_limits.max_request_bytes == WEB_MAX_REQUEST_BYTES
    assert caps.sample.available
    assert not caps.fresh_execution.available and not caps.fresh_extraction.available
    assert not any(caps.extraction_readiness.model_dump().values())


@pytest.mark.parametrize(
    "origin,text,available,truncated",
    [
        (None, "private", False, False),
        ("pdf_text", "a" * 100_001, True, True),
        ("fictional_sample", "<script>inert</script>", True, False),
    ],
)
def test_preview_respects_provenance_and_limit(origin, text, available, truncated):
    db = SimpleNamespace(
        get=lambda *_: SimpleNamespace(origin=origin) if origin else None
    )
    profile = SimpleNamespace(id="profile", profile_version=1, raw_resume_text=text)
    preview = extraction_preview(db, profile)
    assert preview.available is available
    assert preview.truncated is truncated
    assert preview.text == (text[:100_000] if available else None)
