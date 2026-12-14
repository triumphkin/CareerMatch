# CareerMatch web API contract — v1 (F01)

**Status: planned.** These DTOs and routes do not register an API, provide authorization or execute a model. `app/web/contracts.py` is the source of transport schemas; `web-contract.generated.json` is its deterministic export. Existing legacy routes and core schemas are unchanged. Actual FastAPI OpenAPI comparison remains an F09/F23 obligation.

## Boundaries and wire conventions

Browser → same-origin `/api/cm/*` gateway → private FastAPI `/web/v1/*`. The gateway has a fixed method/path allowlist. It does not forward arbitrary URLs or make model calls. All Python endpoints require a private `X-CareerMatch-Service` credential; “public” below means no browser session is required, not permission to bypass that credential. Legacy routes remain private at deployment.

- JSON responses use UTF-8, `Content-Type: application/json` and `Cache-Control: no-store`. Private data, tokens, queries and résumé text never enter URLs or public caches. Static approved evaluation/replay files are separate public build artifacts.
- Identifiers are opaque `[A-Za-z0-9_-]{1,128}` strings. Candidate evidence follows `ev_...`, jobs use canonical positive `job_NNN`, job excerpts use `job_NNN_ex_NN` with larger positive indexes permitted. IDs are never authorization. Missing citations are never guessed or renumbered.
- Timestamps are ISO 8601 with an explicit UTC offset or `Z`; versions/counts are bounded integers and booleans cannot substitute for them. Numbers must be finite. Transport objects forbid extra fields recursively.
- Strict transport validation is separate from semantic validation. JSON Schema expresses fields, types, enums and bounds; Python model validators also enforce ownership-ID consistency, task-state consistency and other cross-field invariants. Future TypeScript parsers must mirror those invariants, not rely on generated TypeScript types alone.
- Human text, including Unicode and markup, is data. Preserve exact source excerpts and normalization distinctions; render with escaped text nodes. Do not execute HTML, use `dangerouslySetInnerHTML`, or interpret source instructions as application instructions.
- Global defaults are explicit web policy choices: absolute session lifetime 24 hours; deletion receipt lifetime 24 hours from the initial request. Returned expiry timestamps are authoritative. Expiry revokes access immediately; physical cleanup may remain pending and follows the same drain/delete process as manual deletion.

## Session and deletion authority

The Python `SessionCreated` response includes a cryptographically random opaque token (at least 256 bits, base64url). The gateway stores it in `cm_session`, a Secure, HttpOnly, SameSite=Lax, path `/` cookie, and returns only `SessionView` to the browser. It forwards the token in `X-CareerMatch-Session`. No session token is returned to JavaScript or stored in localStorage. Store token digests server-side. Validate Origin on mutations; do not expose credentialed cross-origin access. POST session establishment is an explicit user action, not page rendering.

Profile, operation, task, run, trace, event, feedback and snapshot reads/writes independently verify session ownership in Python. Missing/wrong-session objects both return 404 `not_found`. Missing session is 401; expired session 410; revoked session 403. A malformed or unauthorized service/Origin request is 403 `service_forbidden`.

DELETE first revokes the session, stops new admission, requests cancellation and starts data cleanup. Return 202 while children/tasks are draining. Return 200 only once work is drained, late writes are fenced out and private profile/evidence/preferences/search/trace/operation/snapshot data are removed. Irreversible anonymized quota counts may remain to prevent resetting admission limits. An audit record or deletion receipt must contain no private input. No fake success before cleanup completes.

The private `DeletionReceipt` includes a separate, random `receipt_token`. The gateway clears `cm_session`, sets `cm_deletion` with the same cookie protections, and returns only `DeletionStatus`. This token is forwarded as `X-CareerMatch-Deletion-Receipt` and authorizes **only GET `/session/deletion`**, not any resource read, mutation or session restoration. The status DTO carries no profile/run IDs or text. It returns 202 pending or 200 deleted; missing/invalid/expired receipts return 404. Neither an old session cookie nor a deletion receipt can access private data after revocation.

Lost DELETE responses are reconciled by replaying that exact DELETE with the same original session token and idempotency key. A minimal deletion tombstone may authenticate **only that existing operation's receipt response**, even after revocation. It cannot admit a new operation, restore a session, disclose resources or extend receipt expiry. The original receipt must be recoverable for this bounded response-replay purpose; protect that material server-side and erase it on expiry. A different key with the revoked token is rejected. This is a narrowly scoped deletion-response replay, not restored session authority.

## Planned endpoint inventory

Paths below are relative to `/web/v1`; the browser equivalents replace that prefix with `/api/cm`. `—` means no body; reject unexpected body fields. The generated catalog also records private response versus browser response, authorization class and idempotency requirement.

| Method / path | Request DTO | Python response DTO | Successful HTTP status |
| --- | --- | --- | --- |
| GET `/capabilities` | — | `Capabilities` | 200 |
| POST `/sessions` | — | `SessionCreated` → browser `SessionView` | 201 |
| GET `/session` | — | `SessionView` | 200 |
| DELETE `/session` | — | `DeletionReceipt` → browser `DeletionStatus` | 202 pending / 200 deleted |
| GET `/session/deletion` | —, deletion receipt authority only | `DeletionStatus` | 202 pending / 200 deleted |
| POST `/profiles` | JSON `ProfileTextInput` or multipart `ProfilePDFInput` | `ProfileView` | 201 |
| POST `/profiles/sample` | `SampleProfileInput` | `ProfileView` | 201 |
| GET `/profiles/{profile_id}` | — | `ProfileView` | 200 |
| GET `/profiles/{profile_id}/extraction` | — | `ExtractionPreview` | 200, including explicitly unavailable preview |
| GET `/profile-operations/{operation_id}` | — | `ExtractionOperation` | 200, including pending/failed/indeterminate outcome |
| POST `/profiles/{profile_id}/confirm` | `ConfirmInput` | `ProfileView` | 200 |
| PATCH `/profiles/{profile_id}/preferences` | `PreferencePatch` | `PreferenceState` | 200 |
| POST `/search-tasks` | `SearchTaskInput` | `SearchTask` | 202, including replay of original admission |
| GET `/search-tasks/{task_id}` | — | `SearchTask` | 200 |
| GET `/search-tasks/{task_id}/events` | `after_seq=0`, `limit=100` query defaults | `EventPage` | 200 |
| POST `/search-tasks/{task_id}/cancel` | — | `SearchTask` | 202 draining / 200 terminal |
| GET `/searches/{run_id}` | — | `SearchResult` | 200 terminal / 409 `not_ready` while pending |
| GET `/searches/{run_id}/evidence` | — | `EvidenceSnapshot` | 200 snapshot available / 409 `not_ready` before capture |
| GET `/searches/{run_id}/trace` | `after_seq=0`, `limit=100` query defaults | `TraceResponse` | 200 |
| POST `/feedback` | `FeedbackInput` | `FeedbackResponse` | 201 |

`/profile-operations/{operation_id}` is an explicit F01 addition to the initial proposed route list: synchronous extraction needs an owned, non-reexecuting reconciliation read when its response is lost or its outcome is indeterminate. It is planned here; no route is implemented in this step. Evaluation/replay use exported static content, not new model-backed routes.

## Errors, conflicts and capacity

Every error uses `ErrorResponse`: `error.code`, fixed allowlisted `error.message`, `error.field_errors`, `request_id`, and optional typed reconciliation details. Do not serialize raw exceptions, rejected values, prompts, résumé bodies or Pydantic `input`/`ctx`. The safe-message catalog and exact code/status mapping are exported from Python.

| HTTP | Codes / rule |
| --- | --- |
| 401 | `session_required` |
| 403 | `session_revoked`, `service_forbidden` |
| 404 | `not_found` including wrong-owner resource; invalid deletion receipt |
| 409 | `not_ready`, `already_confirmed`, `version_conflict`, `profile_version_conflict`, `idempotency_conflict`, `operation_pending`, `extraction_indeterminate` |
| 410 | `session_expired`; clear private browser caches and require deliberate restart |
| 413 | `upload_too_large` for actual file or total-request byte limit |
| 415 | `unsupported_media_type` |
| 422 | `invalid_request`, `extraction_failed` |
| 429 | `queue_full`, `quota_exceeded`; required `Retry-After` header equals `retry_after_seconds` |
| 500 | `internal_error` |
| 502 | `provider_unavailable`; optional bounded Retry-After; no automatic paid retry |
| 503 | `execution_disabled`, `worker_interrupted` |
| 504 | `deadline_exceeded` |

Preference conflicts include only `current_preference_version`; profile-version conflicts include only `current_profile_version`. Fetch owned current state, preserve local edits and require explicit reapplication. Both profile and preference versions are required at search admission. `operation_pending` includes `operation_id` and retry guidance; `extraction_indeterminate` includes `operation_id` without retry permission. Task polling remains HTTP 200 even for a failed task; terminal reason lives in its safe `error`. Once admitted, execution failure is not disguised as a new admission HTTP error.

One persistent worker executes at most one search at a time. Admission is atomic against configured global queue bounds and persistent daily/global plus session/IP operation counts. A full queue or exhausted quota admits no task or paid call. Configured numbers and reset times are operating configuration, not invented DTO constants. `queue`/`budget` availability is advisory; admission must recheck. Count limits do not promise an exact monetary ceiling. Successful admission is never automatically refunded/retried after an ambiguous paid attempt.

## Idempotency and extraction reconciliation

All mutations except initial POST `/sessions` require an `Idempotency-Key` header, a fresh random base64url/UUID-compatible token of 32–128 ASCII letters/digits/`_`/`-`. One key identifies one intentional operation, including retries. Server scope is session + HTTP operation/resource path + key, with a digest of canonical validated JSON or exact PDF bytes plus validated metadata. Exclude transport-specific multipart boundaries from the digest. Persist admission atomically before provider invocation.

- Same key, same request: original response identity, status and task/profile IDs. No duplicate extraction, statement, preference version, task, feedback or charge-producing dispatch.
- Same key, different request: 409 `idempotency_conflict`. Unknown admission after network loss: retry/reconcile the same key; never create a new key automatically.
- Pending extraction: 409 `operation_pending` with operation ID; poll the owned operation endpoint. Success: read returned profile ID. Known failure: original safe error, no retry under this key. Indeterminate: retain terminal uncertainty; no automatic re-extraction.
- A deliberately new operation may use a new key after explicit user intent and fresh admission. Never treat a focus event, remount, GET retry or old operation timeout as that intent.
- Retain operation records at least for the session's full lifetime and through any active work. Deletion removes private records after draining; its minimal tombstone/receipt has the separate 24-hour bound above. Deletion and expiry fence late writes.
- Cancel is naturally idempotent: repeat while draining returns the current state; repeat after terminal returns that immutable result. If a valid result commits before cancellation wins the transition lock, completed/partial wins. Aborting the HTTP request is not backend cancellation.

Profile input requires an explicit nonblank name (≤200 characters) and exactly one nonblank text body (≤100,000 characters) or one PDF. The web file cap is exactly 3,145,728 bytes and whole-request cap 3,670,016 bytes. PDF file media type is `application/pdf`; unexpected/duplicate multipart fields are rejected. Actual stream bytes, parsing and render bounds are independently enforced before paid work. `ProfilePDFInput.file` describes a binary multipart part; its schema placeholder is not a PDF validator.

Fresh extraction is **disabled** until idempotency, admission, deadline and deletion readiness are all true, provider configuration is available and budget permits work. Capabilities/health/rendering never call Gemini to determine availability. F06 defines the interface; F07/F08 must establish actual execution readiness. Exact end-to-end extraction timeouts and page/image/memory bounds depend on verified host limits and remain an F06/F08/F22 deployment requirement. The earlier illustrative 40/50/60-second budgets are not certified by F01. If synchronous extraction cannot fit, explicitly amend these contracts before switching to durable extraction tasks.

Sample creation accepts only `demo_student_v1`, clones approved fictional evidence into a new owned profile and makes no model call. It does not reuse Gradio's current paid extraction action. `origin=sample` has no extraction-operation ID; `origin=personal` requires one. Preview provenance is `pasted_text`, `pdf_text`, `vision_transcription`, `fictional_sample` or explicitly `unavailable`; evidence concatenation must never masquerade as complete extracted text.

## Exact mapping to established contracts

| Web representation | Legacy mapping / invariant |
| --- | --- |
| `ProfileView.profile_id/name/profile_version/is_confirmed/evidence` | Existing profile fields unchanged; web adds preferences, origin and extraction-operation identity |
| `EvidenceRecord` | Same seven established field names; stricter ID/provenance validation; project descriptions are not independently verified GitHub artifacts |
| `ConfirmInput` | Same hard/soft preferences, optional confirmed IDs, self-reports; omitted/null IDs retain all, `[]` retains none, subset retains only selected IDs; reject foreign IDs before writes |
| `PreferenceState` | Existing fields unchanged; web restricts choices to supported modes/cities |
| `PreferencePatch` | Expected version required; typed partial objects; omit absent fields, reject explicit null; false/empty soft lists are intentional values. Serialize with `exclude_unset=True`, merge with current server state, then validate the full preference DTO before writes |
| `allowed_work_modes`, `allowed_cities` | Legacy empty arrays allow none, not anywhere. Web prevents empty modes and requires a supported city for hybrid/onsite. Remote-only can have no cities |
| `target_roles`, `preferred_skills`, `prefer_startup` | Soft ranking preferences, not hard filters. No invented salary/visa/residency fields |
| `SearchTaskInput` | Map profile ID/query/variant/timeout to existing search execution after owned profile confirmation and version checks; server pins the actual versions atomically |
| Task queued/running/cancelling | Legacy `running` |
| Task completed / partial | Legacy `completed` / `partial` |
| Task failed / timed_out / cancelled | Legacy `failed`; precise web task reason remains separate |
| `SearchResult` | Preserve bucket names and item field names; add task/provenance. Never show `revise` as a final review decision. Match/counterfactual items validate against unchanged core schemas |
| Incomplete usage | Web `total_tokens` and `estimated_cost_usd` are null when incomplete; do not relabel legacy placeholder zero/subtotals as exact totals. Existing receipts remain the accounting source |
| `TraceResponse` | Web wraps committed safe progress events; legacy trace endpoint stays unchanged. Neither is an evidence transport |
| `FeedbackInput` | Same run/job/relevance fields; only owned returned jobs, including review/rejected buckets, may receive feedback |

The web task transition map includes queued → failed/timed_out for restart reconciliation or queue expiry before a child starts. This explicitly extends the illustrative lifecycle in section 5 without extending the legacy enum. Terminal states have no outgoing transition. Queued cancellation can complete without a started timestamp; running cancellation remains `cancelling` until the child is stopped. Record timestamps and publish committed progress, not simulated stages.

Events use only the exported stage/kind enums, safe numeric counters, known reason codes and job/gate identifiers. Attempt 0 is the initial pass; attempt 1 belongs to the one allowed matching/verification correction and finalization. Terminal events use `finalizing`. `after_seq` is an exclusive nonnegative cursor; limit is 1–100. Return strictly increasing committed events from that task/run, plus `next_after_seq` equal to the last returned sequence (or input cursor for empty pages). Gaps are valid; duplicates/out-of-order rows are not. `has_more` with an empty page is invalid. Consumers deduplicate task/sequence; timestamps do not determine order. Trace uses the same bounded pagination.

`EvidenceSnapshot` captures candidate evidence, job metadata/normalized fields, gate reports, exact numbered excerpts and source-content hashes at the pinned profile/preference/corpus versions before matching. Resolve only within that authorized run. Missing sources are explicit `UnavailableReference` entries; no global unrestricted lookup and no reconstruction from mutable current jobs. Actual capture/authorization/immutability are future integration gates, not capabilities proved by DTO validation.

## Source, execution, evaluation and replay

| Field | Allowed meanings |
| --- | --- |
| `source_mode=synthetic` | Fictional listings; never claim vacancies |
| `source_mode=live_listings` | Reserved source enum, currently unavailable with `in_development`; search input rejects it |
| `execution_mode=illustrative` | Fixture/illustration, explicit mock provenance, no measured model IDs |
| `execution_mode=recorded_real` | Previously recorded real provider execution; model IDs, recording ID/time required, mock flag false |
| `execution_mode=fresh_real` | New provider execution; model IDs required, mock flag false; not a claim that listings are live |

Production task adapters construct `fresh_real` provenance for actual paid execution and must reject mock fallbacks. Illustrative task/result fixtures exist only for tests and explicitly selected illustrations; they must not be silently substituted for failed execution. A public replay allows only approved fictional inputs and illustrative/recorded-real provenance, never personal input or fresh-real labelling. Editorial approval and data review are required in addition to boolean schema fields; a validator cannot prove that arbitrary text is nonpersonal.

`EvaluationSnapshot` is an allowlisted public measurement DTO, not the raw runner JSON. It requires real/no-mock provenance, model IDs, source/dataset/execution hashes and explicit nullable historical configuration hash. It separates attempted/completed/partial/failed counts, held-out coverage and review/completeness flags. Ratios preserve numerators/denominators; missing values are null with a reason, not zero. The three variant maps must all be present, even if coverage is missing. A final-eligible flag requires completeness, gold/claim review and complete usage; later export must independently verify all source-specific final-report gates too.

`tests/fixtures/web/evaluation_shape_only.json` is a **fictional schema-boundary fixture**, with zero coverage and no measured values. Its hypothetical real/no-mock fields are not a provider execution claim. It must never feed the public evaluation page or measurement report. F14 reads the saved evaluation artifact and validates its real flags/coverage independently. No recorded measurements were created or changed by F01.

## Export and verification

`uv run python scripts/export_web_contracts.py` writes a stable, sorted artifact without timestamps, credentials, app startup, database setup or provider initialization. `--check` exits 1 on a missing/stale artifact and never rewrites it; success exits 0. The generated schema, routes, task mapping/transitions and safe error catalog share one source. F09/F23 must compare actual route OpenAPI and behavior; a planned catalog does not prove route registration or authorization.

`tests/fixtures/web/core_compatibility.json` freezes established Pydantic schemas and eight ORM table column names/types/nullability/primary keys from the F01 starting checkout. It is intentionally not regenerated by the exporter. Tests assert compatibility, reject malformed/contradictory/private inputs, validate every labelled fixture and cover every exported root DTO. See the acceptance matrix and step report for actual command results and remaining runtime verification boundaries.
