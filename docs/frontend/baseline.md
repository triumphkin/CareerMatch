# F00 — CareerMatch frontend baseline audit

Audit date: 10 December 2026 (Asia/Calcutta). Specification: `docs/FRONTEND_IMPLEMENTATION_PLAN.md`, Version 1.2, sections 1–11 and F00. This is an inventory of the current checkout, not a frontend release or a live-provider certification.

## Checkout and scope

- Branch: `main`.
- HEAD: `98630f2ebf0b0b20a8c4bb431f1df74b64445050`.
- F00 prerequisites: none; no prerequisite step reports are required.
- Existing dirty files: modified `app/ui/gradio_app.py`, modified `scripts/bootstrap_demo.py`, untracked `docs/FRONTEND_IMPLEMENTATION_PLAN.md`. Index was empty. All three were preserved byte-for-byte.
- Only `docs/frontend/baseline.md` and `docs/frontend/steps/F00.md` are added. No application, dependency, model-setting, migration, fixture, or evaluation changes; no staging or commit.
- Read the root instructions and blueprint global/context blocks. The Phase 4 handoff explicitly defers final evaluation and preserves Flash-Lite. The user's current instruction overrides the historical automatic-commit instruction. No future frontend step specifications were read or implemented.

Preservation fingerprints (SHA-256 of working-tree bytes, including existing edits):

| File | SHA-256 |
| --- | --- |
| `app/ui/gradio_app.py` | `32156bcaaef89e1a5ef2829aa087beb1d190909139d366bd893a6c4f079ec21d` |
| `scripts/bootstrap_demo.py` | `17b5f92fc8c912359af4cff1b9d0b12744746071afb571fc7a41bc513ac81dd6` |
| `docs/FRONTEND_IMPLEMENTATION_PLAN.md` | `526106cf036089118500c626a6b6f66d18a4596882585472d6ba446610fcf5fe` |

## Tools and runtime availability

| Component | Observed state | Consequence |
| --- | --- | --- |
| Python / uv | Python 3.12.3; uv 0.13.9 | Required contract tests can run |
| uv cache | Default cache is read-only; initial `uv run` exits 2 | `UV_CACHE_DIR=/tmp/careermatch-f00-uv-cache` permits the same tests without dependency changes |
| Node / npm | Both absent on PATH; version commands return 127 | Frontend commands BLOCKED until runtime is available |
| Docker CLI | 29.1.3 | CLI installed |
| Docker Compose | 2.40.3+ds1-0ubuntu1~24.04.1 | CLI installed; `docker compose ps` exits 1 because daemon socket access is denied |
| PostgreSQL | Read-only connection attempt raises `OperationalError` | DB/version/extension/actual deployed schema verification BLOCKED; do not infer that the user's DB is stopped |
| TestClient local sockets | Socket-pair wake-up probe raises `PermissionError` | HTTP integration checks BLOCKED in this execution environment |
| Browser executables | Chromium, chromium-browser, Google Chrome, Firefox and Playwright absent on PATH; standard Playwright cache absent | No local browser version verified; browser checks NOT RUN. This is not a claim about browsers elsewhere on the user's computer |
| Frontend package | No `frontend/` or root `package.json` | No frontend build, browser fixture suite, or lockfile exists yet |
| Provider credentials | Absent in shell environment; present in effective application settings | `.env` was not dumped. Availability does not authorize or prove successful live calls; none made |

Installed Python package metadata: FastAPI 0.165.0, SQLAlchemy 2.1.9, psycopg 3.3.9, google-genai 3.6.1, Gradio 6.32.0, Pydantic 2.14.3, LangGraph 1.2.22, PyMuPDF 2.1, pytest 9.2.0, Ruff 0.17.5. These are observed installed versions, not proposed upgrades. The manifest requires Python `>=3.12,<3.13`, uses broad dependency lower bounds and a `uv.lock`; no dependency was changed.

## Actual API, DTOs, errors and transactions

Source: `app/api/routes.py`, `app/main.py`, `app/schemas/contracts.py`, `app/services/profile_service.py`, `app/db/session.py`. The route inventory test confirms exactly nine application routes and synchronous route handlers. FastAPI's built-in documentation routes are not included in that nine. Async body parsing and ASGI middleware do not change the synchronous DB contract.

| Method / actual path | Request → response | Persistence and errors |
| --- | --- | --- |
| `POST /profiles` | `DraftInput` JSON, or parsed form/PDF → `ProfileResponse`, 201 | Extracts first; service uses a nested transaction for draft/evidence; route commits. Invalid input 422, unsupported content 415, oversized upload 413; provider failure 502 |
| `POST /profiles/{profile_id}/confirm` | `ConfirmInput` → `ConfirmResponse`, 200 | Locks profile; filters evidence, appends self-reports, creates preferences and confirms atomically; commits. Missing profile 404, already confirmed/preferences present 409, foreign evidence IDs 422 |
| `PATCH /profiles/{profile_id}/preferences` | `PreferencePatch` → `PreferenceState`, 200 | Locks profile; merges/revalidates dictionaries; optional expected-version check; creates next preference version and commits. Unconfirmed/stale version 409, invalid patch 422 |
| `POST /searches` | `SearchInput` → `SearchResponse`, 201 | Commits pinned run/preferences before spawning; blocks for child execution. Hard timeout 504 or worker failure 503 includes safe run ID and incomplete-usage indication |
| `GET /searches/{run_id}` | Identifier → `SearchResponse`, 200 | Read-only persisted run; 404 when absent; `usage_complete` derived from status and failure traces |
| `GET /searches/{run_id}/trace` | Identifier → `{run_id, steps}`, 200; no dedicated response DTO | Read-only, ordered, allowlisted trace; no raw résumé, query, provider prose or evidence transport; 404 when run absent |
| `POST /feedback` | `FeedbackInput` → `FeedbackResponse`, 201 | Validates returned job membership; appends `TraceORM` event and commits. Running run 409, unrelated job 422; no feedback table or automatic retraining |
| `GET /health` | No body → `{status: ok}` | No DB or model call |
| `GET /ready` | No body → readiness object | Checks PostgreSQL major 16, vector extension and queries all eight tables with limit 0; no model call or schema creation; 503 on unready DB |

Legacy error envelope is `{detail, request_id}` plus `X-Request-ID`, not the proposed web error DTO. Validation errors omit rejected inputs; extraction errors are safe fixed text; DB conflicts/unavailability map to 409/503; unexpected errors return generic 500 and log only request ID/error class. Search failures use a structured `detail` object. No session ownership/authentication boundary exists in these legacy routes.

`ProfileResponse` returns `profile_id`, name, profile version, confirmation flag and evidence; it does not return the entire extracted document. Confirmation adds preferences. `SearchResponse` preserves `shortlist`, `needs_review_list`, `rejected_counterfactuals`, pinned profile/preference versions, query, variant, status, usage, latency and timestamp. Legacy statuses remain `running | completed | partial | failed`; variants remain `multi_agent | single_agent | retrieval_only`. Ranking scores are not hiring probabilities.

### Exact limits and input differences from the plan's short summary

| Input | Current implementation |
| --- | --- |
| PDF | 8 MiB (`8 * 1024 * 1024`); MIME must be `application/pdf`, nonempty `%PDF-` bytes, then parser validation |
| Entire request body | 8 MiB + 65,536 bytes, enforced by actual ASGI chunk counts, not only Content-Length |
| Text | 1–100,000 characters; nonblank and NUL-free |
| Name | 1–200 characters; nonblank and NUL-free |
| Form parsing | At most 1 file / 3 fields; part-size setting 100,000; unexpected or duplicate fields rejected; exactly one text/PDF source |
| Additional accepted input | Multipart text and `application/x-www-form-urlencoded` text are also accepted, beyond section 3's abbreviated JSON/PDF inventory |
| Search query | 1–4,000 characters; trimmed and nonblank |
| Timeout | Positive finite numeric value ≤120 seconds; booleans rejected; capped again by application timeout |
| Self-reports | At most 50; skill 1–200 and statement 1–5,000 characters; duplicate case-insensitive skills rejected |
| Evidence confirmation | Optional IDs; duplicate IDs rejected; IDs must belong to the draft |
| Preference update | Nonempty patch; reason 1–1,000 characters; optional expected version 1 through `2**31 - 1` |
| Identifiers | `[A-Za-z0-9_-]{1,128}`; feedback job IDs `job_` plus ≥3 digits, maximum length 128 |

No web-specific 3 MiB upload cap, public capability endpoint, bounded extraction worker, web DTO, queue or idempotency store is implemented yet. Existing extraction scans PDF text, uses vision for total text <200 characters or average <150 per page, and renders at most the first three pages at 150 dpi for that fallback. It rejects missing credentials/mock evidence. The legacy path has no complete parsing/rendering/provider wall-clock deadline or equivalent comprehensive page/memory cap; request-byte limits alone do not provide those protections.

## Persistence, evidence and eligibility

Eight ORM tables: `candidate_profiles`, `candidate_evidence`, `preferences`, `jobs`, `job_metadata`, `job_embeddings`, `search_runs`, `traces`. Types include PostgreSQL JSONB/TSVECTOR and `Vector(768)`. The active-preference partial unique index is `ix_preferences_one_active_per_profile`. `SessionLocal` is synchronous, `autoflush=False`, `expire_on_commit=False`; services use nested transactions and leave outer commit ownership to callers.

`init_db()` creates the vector extension and invokes `Base.metadata.create_all()`. Existing bootstrap calls it by default. No Alembic environment or migration history is present. Actual DB contents could not be checked. Future adoption must distinguish an empty DB from a verified legacy eight-table schema, stamp only a validated baseline, and use reviewed migrations for new web tables. Do not run an initial create-everything migration blindly on the existing database. F00 changes none of this.

- Confirmation with omitted/null `confirmed_evidence_ids` retains all draft evidence; an empty list removes all existing draft evidence; a subset deletes the remainder. Self-reports are then added. This is selection, not arbitrary fact editing.
- Each self-report is explicitly `user_statement` / `self_reported` and increments profile version. Existing evidence remains cumulative across versions; preference updates create new versioned rows and deactivate the previous active row.
- Extracted project descriptions may become `artifact_excerpt` / `project_backed` after source-substring and project-language checks. This does not fetch or independently verify GitHub.
- `allowed_work_modes=[]` means no work modes allowed. `allowed_cities=[]` rejects hybrid/onsite work, while remote eligibility follows the independent remote policy. Legacy validation permits those empty arrays; the proposed UI must not reinterpret them as unrestricted.
- Supported normalizer cities are Bengaluru, Delhi, Hyderabad, Pune, Mumbai, Chennai, San Francisco, New York, Toronto and Vancouver. Bangalore is canonicalized to Bengaluru. This is a finite vocabulary, not India-only city support or worldwide geographic understanding. Remote-region policy is explicitly India-oriented.
- Arbitrary nonblank city strings can currently enter legacy preferences; the normalizer cannot necessarily establish those locations. Future capability-driven controls must expose that limitation explicitly.
- Soft fields are `target_roles`, `preferred_skills`, `prefer_startup`; no salary, visa or broad location-residency filter exists. Hard eligibility is Python/SQL tri-state. Fail takes precedence over unknown; unknown is not acceptance.
- Current legacy traces are redacted operations, not source snapshots or immediately committed live stages. Owned profile restoration, full extraction preview and run-pinned evidence endpoints are absent.

## Reusable isolated search and deployment drift

`run_isolated_search()` in `app/api/routes.py` uses `multiprocessing.get_context("spawn")`, a one-way pipe and a daemon child. It transfers plain state and connection configuration, not a SQLAlchemy session. Child setup creates its own engine/session with connection, statement and lock timeouts. `execute_graph()` uses `RunBudget(8, timeout_seconds)`, streams graph updates into the child transaction and commits on completion. Parent polling includes spawn time in the deadline; its `finally` closes pipe ends, kills any remaining live child, joins for up to one second and closes the process. The route records timeout/failure only after helper cleanup and updates only a still-running run.

This is reusable process isolation, not a durable web queue, cancellation service or restart-recovery mechanism. Trace writes generally become visible at final commit. Killing local work cannot guarantee that provider work already accepted is unbilled. Process-lifecycle behavior was inspected but not re-executed in this restricted environment.

| Configuration source | Chat / fast chat | Embedding |
| --- | --- | --- |
| `app/config.py` defaults | `gemini-3.5-flash-lite` / `gemini-3.5-flash-lite` | `gemini-embedding-2`, 768 |
| Effective settings during audit | Same approved pair | Same model/dimension |
| `compose.yaml` app environment | **`gemini-3.8-flash`** / `gemini-3.5-flash-lite` | `gemini-embedding-2` |
| Saved evaluation `model_ids` (chat, fast, embedding) | `gemini-3.5-flash-lite` / `gemini-3.5-flash-lite` | `gemini-embedding-2` |

Compose drift remains unresolved intentionally; F22 owns alignment per F00. Do not launch Compose app assuming it preserves the approved model. Docker packaging uses Python 3.12-slim, uv 0.5.21, frozen dependency installation, FastAPI on 8000 and exposes 7860; the default command launches FastAPI only. No Next.js service exists. PostgreSQL image is `pgvector/pgvector:pg16`. Bootstrap can perform paid embeddings; it was not executed for this audit.

Current source fingerprints are not historical run-configuration fingerprints:

| File | Current SHA-256 |
| --- | --- |
| `app/config.py` | `f3475c6f7bea31fadd8579fbc02d6356b3b76b382853be6af30f6fec3f0ceb57` |
| `compose.yaml` | `d0306d1718cd34de7f0b984d8583b329e3c66735886eea37e3e81726b91fb9d7` |
| `pyproject.toml` | `a6232ed5210477ed61c45e351dd0433e2e0a464af2983595f91f98ad83865b68` |
| `uv.lock` | `ea50b66a7077945e1a72c71afcaf139e6e5202ec2f83560976c6dda4742b34d7` |

The saved summary records model IDs, canonical dataset hashes and request receipts, but **no full configuration hash or code revision for that run**. Do not invent one or equate current config bytes with historical execution settings. A deliberate later model change needs separate benchmark grouping/artifacts.

## Evaluation and fixture provenance

All paths below exist. Hashes were computed from file bytes; the runner's canonical hashes were separately recomputed with `digest()` / `execution_digest()`. `load_scenarios()` validates the 30 scenarios, split, source paths, corpus hash and contract structure without provider execution. Both canonical hashes match the saved summary.

| Artifact / digest | SHA-256 |
| --- | --- |
| `data/fixtures/jobs_snapshot_300.json` | `65acacade5461ff386cb74f3181a5e4c664931d5be82378bb00e573699fb6eb0` |
| `data/manifests/source_manifest.json` | `92f5843357ec098453e0e2896f3ec9e5102f86d20b9d9b115aea474de2e47474` |
| `evals/scenarios_30.json` file bytes | `d4a52e270808b30367c1165b0bfe901568edc6ce7b0c47dc8a3d09ce0edf192f` |
| Canonical dataset (`dataset_sha256`) | `8ebfc6c6861e6e41dcc14f5a9069874254f15aa603311ae8b16a0f58cc129692` |
| Execution dataset, excluding review sign-off | `9eb3e567c514cfe44e32a1c0e759217ca4b23c5a69a8d75bb87a38d82ec64a5e` |
| `evals/results_summary.json` | `40f9b12c30ee647fb5978ee74d453dd07103db272d0361dff09a66b2bc99fd4c` |
| `docs/evaluation_report.md` | `c3ccc4e2f24c359e1b6a1c150c4802625235d33b279ac8e5d8dc0f91ea789cce` |
| `evals/__init__.py` (dataset/scoring semantics) | `6867ed7390c26604943a79815f3b6f1ebc6a1f2fa75b3939c8144ff07c403e97` |
| `evals/run_eval.py` | `6a3348ee34ac88b03c02dcbbfc18df967f313d18fde937f1996dae89dcf02f0f` |

The manifest and every scenario's corpus hash point to the same synthetic 300-job snapshot. Data is offline-reproducible; source URLs do not establish live vacancies. The 30 synthetic scenarios have 22 dev / 8 held-out assignments and all 30 gold reviews remain pending.

Saved session timestamp: `2026-11-19T20:31:06.007001+00:00`. Flags are `is_live_run=true`, `complete=false`, `eligible_for_final_report=false`, `gold_human_review_complete=false`, aggregate `usage_complete=false`, `used_mock_fallback=false`.

There are 21/96 recorded attempts: 20 completed and one partial; 21/90 final cases, all dev, seven attempts per variant. No held-out phase was reached. Every recorded run has `used_mock_fallback=false`; one run has incomplete usage; none of the 21 outputs has completed semantic claim review. The source field `completed_searches=21` counts attempts, not 21 successful completions. The report's source-file digest and coverage agree with the saved JSON. Known stop classification is `CostAccountingError` following recorded 503/UNAVAILABLE; no provider exception text is reproduced here.

These are existing provisional measurements, not new F00 results. Missing semantic, memory, abstention, fault and held-out measurements must remain unmeasured. No evaluation rerun, metric rewrite or final-report claim was made.

## Test modes and explicit safe selection

Tests use pytest with repository-root imports (`pythonpath=["."]`). There is no blanket live-marker exclusion configured. Missing keys do not safely skip every live test. Existing DB tests generally use real PostgreSQL/schema isolation with provider/embedding doubles; they do not prove live provider behavior. The end-to-end module includes a DB-unavailable skip, so a broad green result would require checking skips carefully.

The four direct live-provider test entry points found by inspecting test definitions, service construction and fixture boundaries are:

1. `tests/test_llm_client.py::test_live_gemini_tiny_json_same_model`
2. `tests/test_llm_client.py::test_live_gemini_schema_thinking_embeddings_and_cache`
3. `tests/test_profile_and_memory.py::test_live_vision_extracts_scanned_resume`
4. `tests/test_verification_agent.py::test_live_injection_and_fabricated_citations`

All four were intentionally NOT RUN: no live provider execution is required by F00. Likewise, `uv run python -m evals.run_eval` and bootstrap/ingestion execution are not safe fixture-test commands. Tests whose names mention live cache separation or live fault mutation can still use injected doubles; names alone are not an authorization or execution-mode check.

The bounded selection actually run for F00 is:

```bash
UV_CACHE_DIR=/tmp/careermatch-f00-uv-cache uv run pytest tests/test_contracts.py
UV_CACHE_DIR=/tmp/careermatch-f00-uv-cache uv run pytest tests/test_retrieval_and_constraints.py tests/test_validators.py tests/test_ingestion.py tests/test_api_endpoints.py::test_all_nine_routes_are_synchronous tests/test_api_endpoints.py::test_redaction_removes_nested_text_and_invalid_structured_types tests/test_api_endpoints.py::test_preference_patch_revalidates_merged_contract_before_any_write -k 'not postgresql'
UV_CACHE_DIR=/tmp/careermatch-f00-uv-cache uv run ruff check .
git diff --check
```

Results: contracts 52 passed; focused regressions 248 passed / 16 PostgreSQL cases explicitly deselected; Ruff passed; whitespace check passed. All return 0 with the temporary uv cache. These cover contracts, corpus normalization, deterministic gates/citations, safe trace filtering, merged-preference validation and nine synchronous routes. They use deterministic fixtures/unit doubles or reject/no-op before provider/DB work. No live model call occurred. HTTP TestClient, database transactions, process lifecycle and browser interactions were not validated by these passes.

## Content inventory and public-use readiness

| Content | Current evidence | Status / dependency |
| --- | --- | --- |
| CareerMatch story, routes, theme and limitations | Approved copy in plan sections 2, 6–8 | Available specification; no frontend exists yet |
| Synthetic sample candidate | Constants in Gradio and bootstrap; synthetic evaluation profiles | Available source material, not a personal résumé. Gradio's current sample action POSTs to extraction and can invoke a model; it is not yet the proposed no-call sample clone |
| Engineering/source material | Existing backend, tests, provisional report and README demo outline | Available; README still labels implemented components as planned, so it is not readiness evidence |
| Maintainer identity/link | README identifies Arjun Singh / triumphkin and links `https://github.com/triumphkin` | Locally documented; link availability not checked |
| Publishable personal résumé | No PDF/DOCX or public résumé asset in the checkout | Missing local approved asset; earlier conversation references do not select a current publishable version |
| Walkthrough/video | README demonstration outline only; no MP4/WebM/MOV asset | Recording, captions/poster and approved replay artifact missing; use the approved “Explore how it works” fallback until a real video exists |
| Other projects / About claims | No approved detailed project content/assets in this checkout | Current descriptions, URLs, contributions and résumé claims need verification; do not invent Arma-flow/RAG details from recollection |
| Fonts, logos and screenshots | No image/font media package identified for the new frontend | Future asset/license dependency, not permission to manufacture external endorsements |

The audit is scoped to this repository. It does not certify availability, recency or publication approval of files stored elsewhere. No private résumé or historical run text was copied into public frontend content.

## Material findings and completion boundary

Section 3's baseline largely matches source. Clarifications are form-text support, the ten-city vocabulary including four North American cities, current dirty Gradio local preview behavior, and explicit separation of historical dataset hashes from absent historical configuration hashes.

Additional existing Gradio risk: `simulate_session_restart()` falls back to prior in-memory evidence when the DB read fails, then labels it “API session confirmed” without a fresh API restoration read. This is not proof of persistence and must not become an acceptance criterion for the replacement. The actual DB-backed restoration is still a future dependency. No fix to the dirty UI was made. Bootstrap also returns a database URL in its readiness dictionary; keep that internal, never use the entire dictionary as a public capability response.

F00's documentation and required deterministic gate are complete. PostgreSQL, Docker daemon, HTTP socket and local frontend/browser runtime verification remain explicitly blocked/unperformed. Those limits do not establish a broken F00 prerequisite: F00 has none and requires an audited inventory, `git diff --check` and contracts tests, not a live application certification. F01 is the next eligible step after user approval; no subsequent step has started.
