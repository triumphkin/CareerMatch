"""Read-only F06 capabilities. Readiness reflects admission wiring, not API keys."""

from app.schemas.contracts import WorkMode
from app.services.ingestion import _CITIES
from app.services.web_execution import fresh_configured
from app.services.web_limits import worker_available
from app.web.contracts import Capabilities, UploadLimits


def capabilities(config=None, db=None) -> Capabilities:
    configured = config is not None and fresh_configured(config)
    worker_ready = configured and db is not None and worker_available(db)
    available = {"available": True, "reason_code": None}
    unavailable = {"available": False, "reason_code": "not_ready"}
    return Capabilities.model_validate(
        {
            "sources": [
                {
                    "source_mode": "synthetic",
                    **(available if worker_ready else unavailable),
                },
                {
                    "source_mode": "live_listings",
                    "available": False,
                    "reason_code": "in_development",
                },
            ],
            "supported_variants": ["retrieval_only", "single_agent", "multi_agent"],
            "supported_cities": list(_CITIES),
            "supported_work_modes": [
                mode.value for mode in WorkMode if mode != WorkMode.UNKNOWN
            ],
            "remote_eligibility_scope": "india",
            "upload_limits": UploadLimits(accepted_media_types=["application/pdf"]),
            "fresh_execution": available if worker_ready else unavailable,
            "fresh_extraction": available if worker_ready else unavailable,
            "provider": available if configured else unavailable,
            "sample": {"available": True, "reason_code": None},
            "replay": {"available": False, "reason_code": "not_recorded"},
            "extraction_readiness": dict.fromkeys(
                [
                    "idempotency_ready",
                    "admission_ready",
                    "deadline_ready",
                    "deletion_ready",
                ],
                bool(worker_ready),
            ),
            "queue": available if worker_ready else unavailable,
            "budget": available if worker_ready else unavailable,
        }
    )
