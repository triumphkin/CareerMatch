"""Spawn boundaries for F08. Only the parent can publish private content."""

import ctypes
import json
import logging
import math
import os
import signal
import sys
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from types import SimpleNamespace

from google import genai
from google.genai import errors, types
from httpx import TransportError
from sqlalchemy import create_engine, delete, func, select
from sqlalchemy.orm import Session

from app.agents.graph import RunBudget, build_graph
from app.api.routes import spawn_context
from app.config import Settings
from app.db.models import JobMetadataORM
from app.db.web_models import (
    WebExtractionORM,
    WebMutationORM,
    WebProfileExtractionORM,
    WebProfileOwnershipORM,
    WebSessionORM,
)
from app.services.llm_client import (
    GeminiRequestError,
    GeminiResponseError,
    GeminiService,
    _chat_rates,
)
from app.services.profile_service import (
    ResumeExtractionError,
    extract_resume_evidence,
    persist_extracted_profile,
)
from app.services.web_idempotency import complete_mutation, request_digest
from app.services.web_limits import consume_quota, lock_extraction_admission
from app.services.web_profiles import profile_view
from app.services.web_progress import job_source, observe
from app.services.web_sessions import SessionAccessError, finish_deletion
from app.services.web_tasks import QueuedTaskLifecycle
from app.web.contracts import ERROR_MESSAGES, ExtractionOperation, SafeError


@dataclass(frozen=True)
class WorkRef:
    session_id: str
    task_id: str
    worker_id: str


class ExecutionFailure(Exception):
    def __init__(self, code):
        self.code = code


def fresh_configured(config):
    if (
        not config.WEB_PAID_WORK_ENABLED
        or not config.GEMINI_API_KEY.strip()
        or config.EMBEDDING_MODEL_ID != "gemini-embedding-2"
        or config.EMBEDDING_DIM != 768
        or not sys.platform.startswith("linux")
    ):
        return False
    try:
        _chat_rates(config.CHAT_MODEL_ID)
        _chat_rates(config.CHAT_MODEL_ID_FAST)
    except ValueError:
        return False
    return config.WEB_PROVIDER_SECONDS * 2 + 2 < config.WEB_EXTRACTION_SECONDS


def arm_parent_death(expected_parent):
    """Linux kills an orphaned child even after an abrupt parent SIGKILL."""
    if not sys.platform.startswith("linux"):
        raise RuntimeError("Web isolation requires Linux process supervision")
    libc = ctypes.CDLL(None, use_errno=True)
    if libc.prctl(1, signal.SIGKILL, 0, 0, 0) != 0:
        raise OSError(ctypes.get_errno(), "Could not arm parent death signal")
    if os.getppid() != expected_parent:
        os._exit(1)


def _child_entry(sender, parent_pid, deadline, target, args):
    logging.disable(logging.CRITICAL)
    try:
        arm_parent_death(parent_pid)
        remaining = deadline - monotonic()
        if remaining <= 0:
            return
        signal.signal(signal.SIGALRM, signal.SIG_DFL)
        signal.setitimer(signal.ITIMER_REAL, remaining)
        target(sender, *args)
    except Exception:  # noqa: BLE001 -- keep private input out of child tracebacks
        try:
            sender.send(("error", "worker_interrupted"))
        except (OSError, EOFError):
            pass
    finally:
        sender.close()


def run_child(
    target, args, seconds, *, on_poll=lambda: None, on_progress=lambda _: None
):
    """Read an allowlisted pipe protocol, and reap before returning or raising."""
    if seconds <= 0:
        raise ExecutionFailure("deadline_exceeded")
    deadline = monotonic() + seconds
    ctx = spawn_context()
    receiver, sender = ctx.Pipe(duplex=False)
    child = ctx.Process(
        target=_child_entry,
        args=(sender, os.getpid(), deadline, target, args),
        daemon=True,
    )
    try:
        child.start()
        sender.close()
        while True:
            on_poll()
            remaining = deadline - monotonic()
            if remaining <= 0:
                raise ExecutionFailure("deadline_exceeded")
            if not receiver.poll(min(0.1, remaining)):
                continue
            try:
                kind, payload = receiver.recv()
            except EOFError:
                code = (
                    "deadline_exceeded"
                    if monotonic() >= deadline
                    else "worker_interrupted"
                )
                raise ExecutionFailure(code) from None
            if kind == "progress":
                on_progress(payload)
            elif kind == "error":
                raise ExecutionFailure(payload)
            elif kind == "result":
                return payload
            else:
                raise ExecutionFailure("worker_interrupted")
    finally:
        sender.close()
        receiver.close()
        if child.pid is not None:
            if child.is_alive():
                child.kill()
            child.join()
        child.close()


class BoundedModels:
    """Reuse SDK response parsing and usage receipts with a web-only request cap."""

    def __init__(self, models, config, budget):
        self.models, self.config, self.budget = models, config, budget

    def _count(self, request):
        contents = request["contents"]
        # Count media as supplied. For text also bound UTF-8 before tokenization.
        text_bytes = len(
            (getattr(request["config"], "system_instruction", "") or "").encode()
        )
        schema = getattr(request["config"], "response_schema", None)
        if schema is not None:
            wire_schema = (
                schema
                if isinstance(schema, dict)
                else schema.model_dump(exclude_none=True)
            )
            text_bytes += len(json.dumps(wire_schema).encode())
        for content in contents:
            text_bytes += sum(len((part.text or "").encode()) for part in content.parts)
        if text_bytes > self.config.WEB_PROVIDER_INPUT_TOKENS:
            raise ResumeExtractionError("Provider input exceeds web limits")
        count = self.models.count_tokens(
            model=request["model"], contents=contents
        ).total_tokens
        if (
            type(count) is not int
            or count + text_bytes > self.config.WEB_PROVIDER_INPUT_TOKENS
        ):
            raise ResumeExtractionError("Provider input exceeds web limits")
        self.budget.record_attempt()

    def _verify_usage(self, response):
        metadata = response.usage_metadata
        prompt_tokens = metadata.prompt_token_count if metadata else None
        if (
            prompt_tokens is not None
            and prompt_tokens > self.config.WEB_PROVIDER_INPUT_TOKENS
        ):
            raise ResumeExtractionError(
                "Provider input usage exceeded the configured bound"
            )
        return response

    def generate_content(self, **request):
        self._count(request)
        request["config"].max_output_tokens = self.config.WEB_PROVIDER_OUTPUT_TOKENS
        return self._verify_usage(self.models.generate_content(**request))

    def embed_content(self, **request):
        self._count(request)
        return self._verify_usage(self.models.embed_content(**request))


class ProviderAttempts:
    def __init__(self, maximum):
        self.maximum = maximum
        self.count = 0

    def record_attempt(self):
        if self.count >= self.maximum:
            raise ResumeExtractionError("Provider attempt budget exhausted")
        self.count += 1


class WebGemini(GeminiService):
    def _read_cache(self, key, response_schema):
        return None

    def _write_cache(self, key, output, usage):
        # Web inputs and provider outputs are private, even in a local worker.
        return None

    def _request(self, call, *, operation):
        # A missing receipt is ambiguous. Web attempts are never retried here.
        try:
            return call()
        except (errors.APIError, TransportError, TimeoutError, ConnectionError):
            raise GeminiRequestError(f"Web provider {operation} failed") from None


@contextmanager
def bounded_provider(config, attempts):
    with TemporaryDirectory(prefix="careermatch-web-") as directory:
        isolated = config.model_copy(
            update={"LLM_CACHE_PATH": str(Path(directory) / "unused.sqlite")}
        )
        if not isolated.GEMINI_API_KEY:
            with WebGemini(config=isolated) as service:
                yield service
            return
        with genai.Client(
            api_key=isolated.GEMINI_API_KEY,
            vertexai=False,
            http_options=types.HttpOptions(
                timeout=int(config.WEB_PROVIDER_SECONDS * 1000),
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        ) as client:
            service_client = SimpleNamespace(
                models=BoundedModels(client.models, config, attempts)
            )
            with WebGemini(config=isolated, client=service_client) as service:
                yield service


def _search_child(sender, config_values, run_id, inputs, seconds):
    config = Settings.model_validate(config_values)
    engine = create_engine(
        config.DATABASE_URL,
        hide_parameters=True,
        connect_args={
            "connect_timeout": 3,
            "options": f"-c default_transaction_read_only=on -c statement_timeout={max(1, math.ceil(seconds * 1000))}",
        },
    )
    with (
        engine.connect().execution_options(
            isolation_level="REPEATABLE READ"
        ) as connection,
        Session(connection, autoflush=False) as db,
    ):
        corpus = dict(
            db.execute(select(JobMetadataORM.job_id, JobMetadataORM.content_hash))
            .tuples()
            .all()
        )
        jobs = {}
        budget = RunBudget(8, seconds)
        budget.used_mock = not bool(config.GEMINI_API_KEY)
        attempts = ProviderAttempts(budget.max_calls)
        result = {}
        captured_at = None

        def stage_event(phase, node, state, duration):
            nonlocal captured_at
            if phase == "finish" and node == "hydrate_context":
                captured_at = datetime.now(UTC).isoformat()
            observe(sender.send, phase, node, state, duration)

        def accept_result(values, receipts, stopped):
            result.update(
                values=values,
                receipts=receipts,
                stopped=stopped,
                attempts=attempts.count,
            )

        state = {
            **inputs,
            "run_id": run_id,
            "pinned_candidate_evidence": inputs["candidate_evidence"],
            "candidate_job_ids": [],
            "hydrated_jobs": [],
            "deterministic_constraints": [],
            "assessments": [],
            "verification_feedback": [],
            "matching_integrity_issues": {},
            "correction_count": 0,
            "model_calls": 0,
            "embedding_calls": 0,
            "searches_used": 0,
            "used_mock_fallback": False,
            "assessments_ready": False,
            "stop_reason": "",
            "shortlist": [],
            "needs_review_list": [],
            "rejected_counterfactuals": [],
        }
        try:
            with bounded_provider(config, attempts) as service:
                final = build_graph(
                    db,
                    budget=budget,
                    llm_service=service,
                    record_trace=False,
                    observer=stage_event,
                    on_inputs=lambda job, meta, checks, _: jobs.update(
                        {job.job_id: job_source(job, meta, checks)}
                    ),
                    result_sink=accept_result,
                    embedding_factory=lambda: bounded_provider(config, attempts),
                ).invoke(state, {"recursion_limit": 16})
        except (GeminiRequestError, GeminiResponseError, ResumeExtractionError):
            sender.send(("error", "provider_unavailable"))
            return
        result["inputs"] = (
            (
                jobs,
                final["candidate_evidence"],
                captured_at,
            )
            if captured_at is not None
            else None
        )
        result["corpus_sha256"] = request_digest(corpus)
        sender.send(("result", result))
    engine.dispose()


class ExtractionRuntime:
    def __init__(self, config):
        self.config = config
        self.origin = None
        self.usage = None

    def provider(self):
        return bounded_provider(self.config, ProviderAttempts(1))

    def capture(self, origin, usage):
        self.origin = origin
        self.usage = usage.model_dump(mode="json")

    @staticmethod
    def check_document(document):
        if len(document) > 12 or any(
            page.rect.width * page.rect.height * (150 / 72) ** 2 > 4_000_000
            for page in document
        ):
            raise ResumeExtractionError("PDF page or render limits exceeded")


def _extract_child(sender, config_values, pdf, raw):
    bound_extraction_memory()
    runtime = ExtractionRuntime(Settings.model_validate(config_values))
    try:
        resume, records = extract_resume_evidence(pdf, raw, web_runtime=runtime)
    except ResumeExtractionError:
        sender.send(("error", "extraction_failed"))
        return
    except (GeminiRequestError, GeminiResponseError):
        sender.send(("error", "provider_unavailable"))
        return
    if not resume.strip() or len(resume) > 100_000 or len(records) > 500:
        sender.send(("error", "extraction_failed"))
        return
    sender.send(("result", (resume, records, runtime.origin, runtime.usage)))


def bound_extraction_memory():
    import resource

    # Leave headroom for inherited library mappings while capping parser growth.
    with Path("/proc/self/statm").open() as stats:
        address_space = int(stats.read().split()[0]) * os.sysconf("SC_PAGE_SIZE")
    target = address_space + 512 * 1024**2
    soft, hard = resource.getrlimit(resource.RLIMIT_AS)
    if soft >= 0:
        target = min(target, soft)
    resource.setrlimit(resource.RLIMIT_AS, (target, hard))


class ExtractionBusy(Exception):
    pass


def admit_extraction(db, session, mutation, config, client_ip):
    lock_extraction_admission(db)
    if db.scalar(
        select(WebExtractionORM.id).where(WebExtractionORM.status == "pending")
    ):
        raise ExtractionBusy()
    now = datetime.now(UTC)
    if session.expires_at <= now:
        raise SessionAccessError("session_expired")
    consume_quota(db, config, "extraction", session.id, client_ip, now=now)
    operation = WebExtractionORM(
        id=mutation.id,
        session_id=session.id,
        status="pending",
        deadline_at=now + timedelta(seconds=config.WEB_EXTRACTION_SECONDS),
    )
    db.add(operation)
    db.flush()
    return operation


def operation_view(operation):
    code = operation.error_code
    return ExtractionOperation(
        operation_id=operation.id,
        status=operation.status,
        profile_id=operation.profile_id,
        error=SafeError(code=code, message=ERROR_MESSAGES[code]) if code else None,
        poll_after_ms=500 if operation.status == "pending" else None,
    )


def stop_overdue_extractions(db, now):
    """Release abandoned slots only after the child timer and a shutdown margin."""
    operation = db.scalar(
        select(WebExtractionORM)
        .join(WebSessionORM, WebSessionORM.id == WebExtractionORM.session_id)
        .where(
            WebExtractionORM.status == "pending",
            WebExtractionORM.deadline_at + timedelta(seconds=2) <= now,
        )
        .with_for_update(of=WebSessionORM, skip_locked=True)
    )
    if operation is not None:
        db.refresh(operation, with_for_update=True)
        if operation.status == "pending":
            operation.status, operation.error_code = (
                "indeterminate",
                "extraction_indeterminate",
            )


def run_extraction(
    engine, config, session_id, operation_id, deadline, upload, *, child=_extract_child
):
    def check_live():
        with Session(engine) as db:
            active = db.scalar(
                select(WebExtractionORM.id)
                .join(WebSessionORM, WebSessionORM.id == WebExtractionORM.session_id)
                .where(
                    WebExtractionORM.id == operation_id,
                    WebExtractionORM.status == "pending",
                    WebExtractionORM.cancellation_requested.is_(False),
                    WebSessionORM.revoked_at.is_(None),
                    WebSessionORM.expires_at > func.clock_timestamp(),
                )
            )
            if active is None:
                raise ExecutionFailure("extraction_indeterminate")

    result, error = None, None
    try:
        check_live()
        result = run_child(
            child,
            (config.model_dump(), upload.pdf_bytes, upload.raw_text),
            (deadline - datetime.now(UTC)).total_seconds(),
            on_poll=check_live,
        )
    except ExecutionFailure as exc:
        error = exc.code
    except Exception:  # noqa: BLE001 -- a paid attempt may have started before any failure
        error = "extraction_indeterminate"

    if result is not None:
        resume, records, origin, usage = result
        if (
            not resume.strip()
            or len(resume) > 100_000
            or len(records) > 500
            or origin not in {"pasted_text", "pdf_text", "vision_transcription"}
            or any(len(record["skill"]) > 200 for record in records)
        ):
            result, error = None, "extraction_failed"

    with Session(engine, expire_on_commit=False) as db, db.begin():
        session = db.get(WebSessionORM, session_id, with_for_update=True)
        operation = db.get(WebExtractionORM, operation_id, with_for_update=True)
        if session is None or operation is None or operation.status != "pending":
            return None, "extraction_indeterminate"
        revoked = session.revoked_at is not None
        now = datetime.now(UTC)
        if (
            revoked
            or operation.cancellation_requested
            or session.expires_at <= now
            or operation.deadline_at <= now
            or error in {
                "worker_interrupted",
                "extraction_indeterminate",
                "deadline_exceeded",
                "provider_unavailable",
            }
        ):
            # The process stopped, but a provider attempt may already be billed.
            operation.status, operation.error_code = (
                "indeterminate",
                "extraction_indeterminate",
            )
        elif error:
            operation.status, operation.error_code = (
                "failed",
                error,
            )
        else:
            resume, records, origin, usage = result
            profile = persist_extracted_profile(db, upload.name, resume, records)
            db.add_all(
                [
                    WebProfileOwnershipORM(
                        profile_id=profile.id, session_id=session_id
                    ),
                    WebProfileExtractionORM(
                        profile_id=profile.id, origin=origin, operation_id=operation.id
                    ),
                ]
            )
            db.flush()
            response = profile_view(db, profile)
            operation.status, operation.profile_id, operation.usage = (
                "succeeded",
                profile.id,
                usage,
            )
            complete_mutation(
                db.get(WebMutationORM, operation.id), profile.id, response
            )
            return response, None
        if revoked or error not in {"deadline_exceeded", "provider_unavailable"}:
            error = operation.error_code
    if revoked:
        with Session(engine) as db:
            finish_deletion(db, session_id, BoundedWorkLifecycle())
    return None, error


class BoundedWorkLifecycle(QueuedTaskLifecycle):
    supports_paid_work = True

    def request_stop(self, db, session_id):
        super().request_stop(db, session_id)
        operation = db.scalar(
            select(WebExtractionORM)
            .where(
                WebExtractionORM.session_id == session_id,
                WebExtractionORM.status == "pending",
            )
            .with_for_update()
        )
        if operation is not None:
            operation.cancellation_requested = True

    def is_drained(self, db, session_id):
        return (
            super().is_drained(db, session_id)
            and db.scalar(
                select(WebExtractionORM.id).where(
                    WebExtractionORM.session_id == session_id,
                    WebExtractionORM.status == "pending",
                )
            )
            is None
        )

    def delete_private_data(self, db, session_id):
        super().delete_private_data(db, session_id)
        from app.db.web_models import WebQuotaORM

        db.execute(
            delete(WebQuotaORM).where(WebQuotaORM.scope == "session:" + session_id)
        )
