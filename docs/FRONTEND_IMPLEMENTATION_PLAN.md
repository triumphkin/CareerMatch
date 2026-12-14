# CareerMatch — React Frontend Implementation Plan

Version: 1.4 — lean testing and one rolling progress log  
Prepared: 10 December 2026  
Updated: 11 December 2026  
Status: planning document; frontend implementation and application tests have not been performed by creating this file.

## 1. Purpose and instructions for the implementing AI

Build a public, recruiter-facing CareerMatch website using React, TypeScript and Next.js/Node.js, connected to the existing Python/FastAPI search engine. Replace the Gradio interface after feature parity and verification. The result must explain the project, offer a guided working demo, expose source evidence and actual execution progress, present honest evaluation results, and introduce Arjun and his other projects.

This is a self-contained specification for an AI joining the project without the conversation. Read sections 1–11 before implementing any step. Then read the requested step and its dependencies. Steps are `F00`–`F24`, distinct from the historical backend blueprint steps.

No test suite can guarantee zero bugs. The standard is explicit contracts, meaningful automated tests, real integration verification, browser inspection, and honest reporting of unavailable checks and remaining limitations. Do not turn a blocked test into a claim of success.

### Document provenance

The project was inspected at `/home/axjn/Documents/CareerMatch/CareerMatch` on 10 December 2026. The desktop connection failed while the initial document was being saved. This complete copy was reconstructed in a new workspace from the inspected source and the written plan. The original repository is not mounted in that workspace. Therefore F00 must revalidate the checkout before implementation. Revision 1.2 rechecked the relevant local code and updates the complete saved plan and the incomplete desktop draft. This remains a specification, not an implementation report.

### Revision 1.2 scope

Retain F00–F24 so existing references and focused verification boundaries stay valid. Simplify the work within those steps rather than compressing unrelated features into large steps. Keep all four routes, the dark-purple visual direction, thoughtful motion, linked evidence, real progress, privacy, evaluation honesty and replay.

Changes incorporated: standard Alembic with an explicit existing-schema baseline; one persistent search worker; conditional terminal writes and restart recovery instead of renewable leases; persistent atomic count quotas instead of a custom dollar-reservation ledger; reuse of existing `spawn` isolation; bounded uploads and real extraction deadlines; deletion completed in F08; Chromium-first testing with optional extra engines; no mandatory custom gesture physics, pixel-diff framework or separate animation suite. These are scope reductions, not permission to remove cancellation, source integrity or session ownership.

### Execution rules

1. Implement only requested steps. A plan is not authorization to deploy publicly, run the full paid benchmark, or rewrite unrelated backend logic.
2. Read the actual checkout and applicable instructions. Current explicit user instructions take precedence over historical examples here. Record material differences rather than guessing.
3. Preserve existing uncommitted work. At inspection, `app/ui/gradio_app.py` and `scripts/bootstrap_demo.py` were modified. Never reset, overwrite or commit these changes incidentally.
4. Every step declares dependencies, owned files, implementation tasks, verification and a done condition. Steps may proceed independently after their prerequisites are satisfied. Independence does not mean duplicate shared contracts or ignore integration.
5. Append a 4–5 line entry for each requested step to `docs/frontend/PROGRESS.md`; do not create per-step report files. Read this log first in a new chat; consult historical reports only if a specific missing detail requires it. Shared-file edits are permitted only at named integration points. If an interface needs revision, document the amendment and add a regression test; do not silently broaden scope.
6. Preserve existing core schema field names/types. Prefer new web DTOs and additive tables to changing established contracts. New tables require versioned migrations, not only `create_all()`.
7. Use `uv` for Python and `npm` with a committed lockfile for the frontend. Do not upgrade Python dependencies or change model settings to solve a UI problem.
8. Fixtures and provider doubles are explicit test data. They must never masquerade as fresh real execution or become evaluation measurements.
9. Never print secrets, whole environment dumps, résumé bodies, provider prompts or arbitrary provider exceptions. Log only allowlisted safe diagnostics and identifiers.
10. No model calls from page rendering, builds, health checks or ordinary fixture tests. No unbounded retry loops, focus-triggered search reruns, or mutation retry with a newly generated idempotency key.
11. Run the focused tests and relevant regressions for each step. Missing tools, network, DB or browser mean blocked verification, not a pass.
12. Commit only the current step's intended files after its gate passes, if requested or required by applicable repository instructions and permitted. Do not stage unrelated work.
13. The old blueprint's Gradio-specific Phase 4 is historical context. This plan defines the proposed web replacement; it does not mark unfinished evaluation gates complete.
14. Do not automatically delegate or spawn agents. The dependency map describes safe work boundaries, not permission to create additional agents.

### Lean testing override — applies to every step

The user-approved **Lean Testing Override (Token Budget Protection)** in `AGENTS.md` takes precedence over conflicting test-volume and output requirements in this document. Apply it when reading every F00–F24 verification gate; existing long case lists describe acceptance coverage, not a requirement to duplicate each case in a browser spec.

- Put validation, edge cases and state transitions in parameterized pytest/Vitest tests. Keep new test files concise (approximately 80–150 lines maximum); share setup rather than repeat boilerplate. Do not delete existing valuable tests or rewrite completed steps solely to fit this target.
- Add only **1–2 logical Playwright smoke tests per step**, across its spec files in total: the happy path and one important failure. Reuse these for required viewport/theme coverage. Record deeper browser journeys for F19. Retain real PostgreSQL integration for migration, ownership, atomicity and concurrency; mocked unit tests cannot establish those guarantees.
- Use scoped, compact, fail-fast commands. Append explicit current-step files/node IDs to the templates below; never interpret the bare pytest template as authorization for full-suite or live-provider execution. Run only applicable tools.

```bash
uv run pytest -q --tb=short -x <current-step-test-files-or-node-id>
npm --prefix frontend run test:unit -- <current-step-test-path> --reporter=minimal --bail=1
npm --prefix frontend run test:e2e -- <current-step-smoke-spec> --reporter=line --max-failures=1
```

If the pinned Vitest runner rejects `minimal`, use a supported compact reporter such as `dot`, record the substitution and do not upgrade dependencies for output formatting. For debugging, rerun only the failing test by exact node ID/name, `-k`, or a current-step-scoped `--last-failed`; widen only when a new failure/change requires it. Run older relevant regressions once at the end, or give the user exact commands. User-run checks stay `BLOCKED` until results are supplied.

Keep each progress entry **4–5 nonblank lines** with status, key decisions/deviations, verification pass/fail and test mode, blockers and F19 coverage deferred. Include exact commands/exit codes in the completion reply or an optional fifth log line when needed. Retain applicable lint/typecheck/build/accessibility checks. F19 owns deep browser integration; F23/F24 may rerun the established release checks once. This override reduces repetition, not correctness requirements or the distinction between fixture tests and live-provider evidence. No commits unless requested.

### Required rolling progress entry

Use only `docs/frontend/PROGRESS.md` for ongoing step summaries. Append after the requested step; do not create or update `docs/frontend/steps/Fxx.md`. Existing reports remain historical evidence. The shared log is an explicitly allowed documentation integration point for every step, always relative to the repository root even when its implementation files are under `frontend/`.

```markdown
## Fxx — Step title (`DONE` | `BLOCKED` | `IN PROGRESS`)
- **Decisions/Changes:** Key decisions, changes and deviations.
- **Verification:** Check names (pass/fail, test mode); unavailable checks are BLOCKED.
- **Blockers / Notes:** Remaining blockers, limitations or deferred dependencies.
```

Choose one actual status. Keep 4–5 nonblank lines per entry; a fifth line may record essential reproduction details. DONE requires the current step's gate to pass, not all later integration to exist. If a step is resumed, append a new entry; its latest entry is authoritative. A new chat reads this single log for current status, then only necessary specifications/integration files. Do not copy long test output or invent completion from example entries. Requested exact commands/exit codes still belong in the completion reply. Do not retroactively claim old checks were rerun when migrating historical summaries.

## 2. Product brief and content rules

### Audience and routes

Design for an AI/LLM engineering recruiter and an engineering interviewer. A visitor should understand the purpose quickly, explore a short demonstration, and inspect technical details at their own pace. These are content goals, not promised model latency.

| Route | Navigation label | Responsibility |
| --- | --- | --- |
| `/` | Overview | Product story, illustrative example, video, architecture and engineering decisions |
| `/demo` | Try CareerMatch | Input → evidence review → preferences → search → results → refinement |
| `/evaluation` | Evaluation | Coverage, three-way comparison, definitions, scenarios and limitations |
| `/about` | About & résumé | Verified background, résumé, contribution, selected projects and links |

Use real routes with browser history and direct navigation. Do not implement the whole website as four hidden tabs. Navigation must preserve active work. Never put private résumé text or authorization tokens in URLs. Public recorded scenarios may use stable slugs.

### Approved story

Hero: **“A matching title is only the beginning.”**

Supporting copy: **“CareerMatch turns your résumé and preferences into a small job shortlist—with supporting evidence, eligibility checks, and clear unknowns.”**

Primary CTA: **“Try the demo.”** Secondary: **“Watch the walkthrough”** when a real video exists; otherwise **“Explore how it works.”**

Arjun's supplied motivation: internship listings mentioning Python and RAG looked relevant, but descriptions sometimes required three years of experience, completed graduation or US-only remote eligibility. Newly learned skills could be absent from his résumé. CareerMatch explores explicit constraints, evidence provenance, persistent preferences and measurable agent tradeoffs.

Four engineering themes:

1. Deterministic eligibility checks alongside model explanations.
2. Evidence provenance and versioned preferences.
3. Bounded Discovery → Matching → Verification orchestration.
4. Evaluation against simpler baselines, including cost and latency.

### Accuracy rules

- Synthetic job listings are not vacancies. Label them in inputs, results, replay and exports.
- Dataset source and execution mode are separate. A fresh real-model run can operate on synthetic jobs.
- Live listings are unavailable/in development. Selecting that unavailable control must not dispatch a request.
- Citation integrity validates references, not semantic truth. Verification remains fallible.
- `artifact_excerpt` / `project_backed` can mean a concrete project description supplied in résumé text. Do not claim independent GitHub verification.
- Supported-match explanations cite candidate and job evidence. Do not claim every gap or unknown has dual citations if the contract does not provide them.
- Unknown is neither pass nor fail; preserve it as review-needed information.
- Retrieval/model ranking scores are not probabilities of suitability or hiring. No fabricated match percentage.
- Successful empty results, review-only results, partial runs and provider failures are distinct.
- Do not claim competitors never inspect descriptions or invent their motives, traffic, response times or product history.
- Do not claim three agents are better until the measured evidence supports the precise claim.
- Do not promise 3–8 second searches. The inspected partial multi-agent subset had about 41 seconds median search-stage latency under its recorded conditions.
- Relevance feedback is stored. It does not automatically train the system or change ranking.
- Deterministic gates consistently evaluate normalized fields. They do not establish perfect interpretation of arbitrary real job prose.
- Role interests and preferred skills are soft preferences, not automatically hard filters.

## 3. Inspected repository baseline

Revalidate all items in F00. Do not treat planned endpoints later in this document as already implemented.

### Existing code

| File/module | Observed responsibility |
| --- | --- |
| `app/api/routes.py` | Nine endpoints, validation, confirmation, preference updates, isolated search, safe traces, feedback |
| `app/main.py` | FastAPI setup, request IDs, bounded body intake, safe errors |
| `app/services/profile_service.py` | PDF/text extraction, evidence, self-reported statements, preference versioning |
| `app/services/ingestion.py` | Deterministic normalization, numbered excerpts, limited city vocabulary |
| `app/services/retrieval.py` | PostgreSQL full-text + cosine retrieval, rank fusion and shared gates |
| `app/services/constraints.py` | Shared pass/fail/unknown eligibility rules |
| `app/agents/graph.py` | Bounded workflow, call/time limits, correction routing and persistence |
| `app/agents/validators.py` | Citation/provenance integrity |
| `app/agents/verification.py` | Batched semantic audit and correction decisions |
| `app/db/models.py` | Existing eight-table schema, no browser ownership model |
| `app/ui/gradio_app.py` | Current UI, retained until replacement verification |
| `docs/evaluation_report.md`, `evals/results_summary.json` | Provisional saved evaluation evidence |
| `evals/scenarios_30.json`, `evals/__init__.py` | Dataset and scoring semantics; verify paths |
| `compose.yaml`, `Dockerfile`, `scripts/bootstrap_demo.py` | Existing packaging and seed workflow |

### Existing API

| Method/path | Contract and behaviour |
| --- | --- |
| `POST /profiles` | JSON `{name, raw_text}` or multipart `name` plus PDF `file`; exactly one source |
| `POST /profiles/{id}/confirm` | Hard/soft preferences, optional confirmed evidence IDs, self-reported `{skill, statement}` entries; one-time confirmation |
| `PATCH /profiles/{id}/preferences` | Partial hard/soft dictionaries, reason, optional expected version; stale version yields 409 |
| `POST /searches` | Profile, query, variant, timeout; currently blocks until execution ends |
| `GET /searches/{id}` | Persisted status, pinned versions, results and usage |
| `GET /searches/{id}/trace` | Redacted operations/counters, not a raw transcript or evidence transport |
| `POST /feedback` | Run ID, returned job ID, `relevant`/`not_relevant` |
| `GET /health` | Process health independent of DB |
| `GET /ready` | PostgreSQL/pgvector readiness |

Observed limits: PDF 8 MiB; raw text 100,000 characters; name 1–200; query 1–4,000; added skill 1–200; statement 1–5,000; at most 50 added skills; search timeout at most 120 seconds. Read source constants again before exposing them as capabilities.

Result arrays: `shortlist`, `needs_review_list`, `rejected_counterfactuals`. Legacy search status: `running | completed | partial | failed`. Do not invent different wire names.

### Gaps and hazards

1. No React package or frontend tests exist yet.
2. Blocking search does not promptly return a run ID; graph trace updates generally commit at completion. Polling existing routes alone cannot deliver live stages.
3. No anonymous browser-session ownership boundary. Random IDs are not authorization.
4. No profile/current-preference restoration GET endpoints.
5. Upload returns evidence, not a full extracted document preview. Joining excerpts is not a faithful full résumé extraction.
6. Browser results need authorized, run-pinned excerpt retrieval, not only citation IDs.
7. Confirmation supports accepting/rejecting evidence and adding statements; arbitrary inline editing of extracted facts is unsupported.
8. Geography is India-oriented with finite recognized cities. A generic-looking form must expose the actual supported scope.
9. Empty work modes/cities mean allow none, not anywhere. Hybrid/onsite require an allowed office city.
10. `app/config.py` used Flash-Lite for both chat roles; Compose explicitly overrode matching to 3.8. Resolve configuration drift without silently changing the user's model choice.
11. Existing API tests assert exactly nine routes. Deliberately update route inventory while preserving legacy contract/synchronous DB assertions.
12. README status is stale/planned in places; do not copy it as proof of release readiness.

### Evaluation baseline

The inspected report records 21/96 planned attempts: 20 completed, one partial, no held-out phases reached, pending gold/semantic claim review and one incomplete usage receipt. No mock fallback does not imply a complete benchmark. F14 must read the source again and preserve exact coverage and missingness; never hardcode these counts into page components.

## 4. Architecture decisions

### Frontend stack

- Next.js App Router + React + strict TypeScript, with Node.js serving the web app.
- Independent `frontend/` package, committed lockfile and `npm ci`.
- Choose mutually supported stable versions using official documentation in F02; pin runtime and package versions. This plan intentionally does not guess future versions.
- CSS Modules with shared CSS variables. Avoid several overlapping styling systems.
- Motion for React where orchestration is needed; CSS for simple transitions; centralized reduced-motion handling.
- Accessible headless primitives for complex widgets when needed; native controls when sufficient.
- TanStack Query for remote data, one reducer for local demo workflow. No duplicate server-state stores.
- Generated transport types plus runtime validation at the JSON boundary.
- Vitest/Testing Library for behaviour; Playwright for browser flows; axe checks plus manual accessibility review.

### Data flow

Browser → same-origin Next.js `/api/cm/*` gateway → private FastAPI `/web/v1/*` adapter → existing Python services/PostgreSQL.

Node owns web presentation and cookie forwarding. Python owns extraction, evidence, preferences, eligibility, model work and durable task state. Do not rewrite the matcher in JavaScript.

The gateway uses a fixed method/path allowlist, adds a private service credential and forwards an opaque session token from an HttpOnly cookie. Python independently checks session ownership. Never implement an unrestricted URL proxy. Keep legacy routes private in production.

### V1 operating boundary

One persistent search worker, one active search at a time, bounded queued tasks, and a separately bounded extraction subprocess. PostgreSQL remains the durable task store. No Redis/Celery, multi-worker lease scheduler or automatic retry of potentially billed work is required.

Enforce a single worker across deployment overlap with one PostgreSQL session advisory lock held on a dedicated connection. This small ownership guard is separate from migrations; it is not a custom migration engine. If that connection is lost, the worker must stop accepting work and terminate its child. New worker startup uses stop-before-start container lifecycle and reconciles interrupted tasks only after old processes cannot publish. Conditional database updates and a final session/deletion check remain required even with one worker. If a host cannot enforce these boundaries, revisit deployment instead of claiming the simplification is safe.

Use atomic daily/global and session/IP operation counts, maximum input/output tokens, candidate pool, retry/model-call bounds and a kill switch. Counts bound admitted work; they do not guarantee an exact currency ceiling. Retain existing receipt accounting and represent missing usage as unknown. No refund/retry of ambiguous paid work automatically.

### Durable execution

Use a PostgreSQL-backed search-task queue with a separate Python worker and ordinary polling of committed progress. SSE/WebSockets are optional future optimizations.

The durable queue returns a task/run ID immediately; separately committed event records make intermediate stages visible. This fits synchronous SQLAlchemy and avoids relying on long-lived HTTP streaming infrastructure.

Do not use an untracked thread, a Next.js request lifecycle or FastAPI `BackgroundTasks` as the durable owner of a paid search. Browser disconnection cannot mean cancellation or automatic duplication.

Keep existing synchronous legacy endpoints compatible. New web task endpoints have separate contracts and can reuse existing graph/process execution.

### Directory layout

```text
frontend/
  src/app/                         # routes, boundaries, allowlisted API gateway
  src/components/ui/               # accessible controls
  src/components/layout/           # navigation and containers
  src/features/profile/
  src/features/preferences/
  src/features/workspace/
  src/features/results/
  src/features/evaluation/
  src/features/replay/
  src/features/overview/
  src/features/about/
  src/lib/api/                     # generated types, parsers, client
  src/lib/server/                  # private gateway helpers
  src/lib/motion/
  src/styles/
  src/content/                     # approved public content only
  public/media/
  public/resume/
  tests/unit/
  tests/e2e/
  tests/fixtures/                  # labelled synthetic test data
app/web/                          # web DTOs, adapter routes, ownership
app/workers/                      # durable worker
app/services/web_*.py              # sessions/tasks/snapshots/budgets
app/db/web_models.py               # additional tables in existing metadata
alembic/                          # reviewed revisions and environment
alembic.ini
scripts/export_web_contracts.py
scripts/export_web_evaluation.py
scripts/run_web_integration.py
docs/frontend/PROGRESS.md         # single rolling status log
```

## 5. Contracts to freeze in F01

These are proposed contracts, not existing endpoints. Define source DTOs in `app/web/contracts.py`; keep established core contracts stable.

### Safe errors and capabilities

Error envelope:

```json
{"error":{"code":"safe_code","message":"Safe explanation","field_errors":{}},"request_id":"opaque-id"}
```

Field errors use known field names, not rejected input values. Never return provider exception text, prompts, credentials or entire request bodies.

Capabilities include contract version, supported source modes/variants, upload limits, supported cities/work modes, remote-eligibility scope, real-model availability, safe queue/budget availability, and replay availability. No secret/configuration dump.

Synthetic fresh execution is available only when corpus, provider configuration and budget permit. Live listing source is unavailable with `reason_code=in_development`.

### Proposed web endpoints

Browser requests go through same-origin gateway equivalents of these internal paths. All resource reads/mutations are authorized in Python.

| Method/path | Response / rule |
| --- | --- |
| `GET /web/v1/capabilities` | Safe supported capabilities; no model call |
| `POST /web/v1/sessions` | Create anonymous session; token returned only to trusted gateway |
| `GET /web/v1/session` | Owned active profile/task/run IDs and expiry, no raw résumé |
| `DELETE /web/v1/session` | Revoke, cancel/drain, remove private data; 202 pending or confirmed completion, duplicate-safe |
| `GET /web/v1/session/deletion` | Status only via restricted deletion receipt; no private data or mutation authority |
| `POST /web/v1/profiles` | Existing valid text/multipart forms; required idempotency key |
| `POST /web/v1/profiles/sample` | Clone approved fictional sample; no model call; sample origin |
| `GET /web/v1/profiles/{id}` | Owned profile/evidence and current preferences |
| `GET /web/v1/profiles/{id}/extraction` | Bounded private preview with available/truncated/provenance metadata |
| `POST /web/v1/profiles/{id}/confirm` | Existing semantics plus idempotency |
| `PATCH /web/v1/profiles/{id}/preferences` | Require expected version; conflict is explicit |
| `POST /web/v1/search-tasks` | Atomically queue; 202 with task/run IDs, status and poll delay |
| `GET /web/v1/search-tasks/{id}` | State, active stage, pinned versions, cancellation and safe errors |
| `GET /web/v1/search-tasks/{id}/events?after_seq=N` | Ordered committed bounded event page and cursor |
| `POST /web/v1/search-tasks/{id}/cancel` | Idempotent request; cancellation complete only after worker stopped |
| `GET /web/v1/searches/{id}` | Existing result fields plus web source/execution metadata |
| `GET /web/v1/searches/{id}/evidence` | Run-pinned candidate/job excerpts and integrity diagnostics |
| `GET /web/v1/searches/{id}/trace` | Existing redacted trace semantics |
| `POST /web/v1/feedback` | Authorized returned job; idempotency |

Evaluation/replay content is a validated public build artifact, not a per-visit live DB/Gemini request.

### Task lifecycle

```text
queued → running → completed | partial | failed | timed_out
queued → cancelled
running → cancelling → cancelled | completed | partial | failed | timed_out
```

Use these states only in the new task DTO/table. Do not silently extend the legacy search enum. Map task completion/partial to legacy completion/partial; timeout/failure/cancellation map to legacy failed where required, with precise reason preserved in web metadata.

Terminal states are immutable. A result committed before cancellation obtains the transition lock wins the race. Duplicate events/claims/retries cannot reopen terminal work. A deliberate retry creates a new task/key, linked to the prior attempt for display only.

### Progress event

```json
{
  "contract_version":1,
  "task_id":"opaque-id",
  "run_id":"opaque-id",
  "seq":12,
  "stage":"verification",
  "attempt":1,
  "kind":"stage_completed",
  "occurred_at":"2026-12-10T12:00:00Z",
  "duration_ms":730,
  "summary":{"candidate_count":6,"correction_count":0,"usage_complete":true}
}
```

Values above are illustrative. Freeze enums in F01. Stages: queued, discovery, retrieval, hydration, matching, verification, finalizing. Kinds include task queued/started; stage started/completed; correction requested; task terminal states.

Events allow only counters, safe IDs, gate outcomes and reason codes. No raw résumé, full query, arbitrary model prose, provider prompts, chain of thought or exception strings. Excerpts use the separate private evidence endpoint.

Sequence determines order; client timestamps do not. De-duplicate by task/sequence. Include correction attempt. Bounded event pages, e.g. 100 records, prevent unlimited reads. Missing sequence numbers do not justify fabricated events.

### Evidence snapshots

Capture the actual candidate evidence, hydrated job excerpts, normalized constraints/reports, source metadata, profile/preference versions and corpus/content hashes used for the run. Snapshot before matching generates source-linked claims. Historical evidence must never be rebuilt from changed current job rows.

The endpoint returns maps keyed by actual source IDs and explicit unavailable-reference diagnostics. Never resolve a bad ID to a nearby excerpt. No unrestricted global job/evidence lookup.

The raw extracted-text preview is separate, bounded, owned and no-store. Do not expose it through trace/events. Project-description provenance must remain accurate.

### Preference field mapping

| UI control | Core field / exact meaning |
| --- | --- |
| Target roles | `soft_preferences.target_roles`; soft preference |
| Preferred skills | `soft_preferences.preferred_skills` |
| Startup preference | `soft_preferences.prefer_startup` |
| Work modes | `hard_constraints.allowed_work_modes`; at least one selected |
| Office cities | `hard_constraints.allowed_cities`; required for hybrid/onsite |
| Require remote eligibility from India | `require_india_remote_if_remote`; label scope explicitly |
| Require current-student eligibility | `require_student_eligible`; unchecked does not exclude students |
| Exclude completed-degree requirement | `exclude_completed_degree_required` |
| Maximum experience a job may require | `max_required_yoe`; finite nonnegative value |
| Excluded listing keywords | `excluded_keywords`; explicit hard exclusions |

Do not add salary, visa, worldwide residence, degree-level or industry filters without defined backend support. Empty city/mode arrays do not mean unrestricted. Supported cities come from the normalizer-backed capability list; unsupported cities are not silently ignored. Broader geography is separate backend work.

### Upload and extraction contract

F06 defines `WEB_MAX_PDF_BYTES = 3 * 1024 * 1024` (3 MiB) and `WEB_MAX_REQUEST_BYTES = 7 * 1024 * 1024 // 2` (3.5 MiB, including multipart fields/headers). They are web-specific limits; keep legacy behaviour stable unless explicitly amended. Bound name/other fields and reject unexpected multipart parts. Publish file and total limits in capabilities; export nonsecret gateway limits from the same maintained configuration at build/deploy. Fail a deployment consistency check if frontend/gateway/backend values differ.

Enforce actual streamed byte counts at the ingress/gateway and FastAPI; Content-Length is an early check only. Backend validates file bytes, type and parseability. A 3 MiB PDF with permitted metadata must fit the request cap; a request with excessive extra fields may correctly fail. Reject over-limit input before paid extraction. Limit parsed text, PDF pages, rendered image size, memory and execution time too: a small compressed PDF can be expensive to decode.

The inspected legacy middleware already includes 64 KiB multipart overhead above its 8 MiB PDF limit. `/web/v1/capabilities` is a new endpoint, not an existing source of mismatched limits. A lower web limit is a deliberate deployment choice, not a claim that the old middleware forgot multipart overhead.

Synchronous web extraction may use an illustrative 40 s server work deadline, 50 s gateway upstream deadline and 60 s outer request timeout only after the host's actual total/upload/response limits are verified. The server deadline must cover parsing, provider attempts/backoff, persistence and shutdown margins. Node fetch abort and cancellation of a waiting Python thread do not stop synchronous paid work. F08 supplies process isolation and bounded provider calls, marks ambiguous outcomes honestly, and prevents late writes. F06 exposes the interface with tests; fresh personal extraction remains disabled until F07 idempotency and F08 admission/deadline/deletion gates pass. Sample/replay remain usable.

If reliable extraction cannot fit the selected host's request budget, amend F01 to a durable extraction task and update F06/F08/F09/F10 tests together before release. Do not silently turn POST into a different response shape. Remote provider work already accepted may still be billed after local termination; never promise otherwise.

### Idempotency

- Generate one random key per intentional mutation; keep it for retries of that same operation.
- Uniqueness scope: session + operation + key. Persist request digest/status/response identity.
- Same key/different body: 409. Same key/same body: existing response/task.
- Guard extraction before paid provider invocation. Concurrent duplicates must not create duplicate calls.
- If a process dies after possibly billed extraction, record indeterminate outcome; do not automatically re-extract.
- GET retries are bounded. Mutation retries never create a new key automatically. Tab focus, remount or failed polling cannot re-POST a search.

## 6. Dark-purple design specification

### Theme policy

The website stays dark purple under both browser/OS light and dark preferences. A second light-site palette is optional future scope. Set explicit backgrounds/foregrounds and `color-scheme: dark` at the root, before hydration. No client-only theme initialization that flashes white.

Respect forced-colour accessibility overrides. Do not globally disable high-contrast modes. Arbitrary browser extensions rewriting CSS are outside a universal guarantee; native light/dark preferences are required test cases.

| Token | Initial value | Purpose |
| --- | --- | --- |
| `--bg-page` | `#0B0911` | Body and overscroll |
| `--bg-panel` | `#15111F` | Workspace and cards |
| `--bg-raised` | `#21192F` | Raised/selected surfaces |
| `--accent` | `#A78BFA` | Primary action, active stage, selected evidence |
| `--text-primary` | `#F4F0FA` | Main text |
| `--text-secondary` | `#B8AEC8` | Supporting text |

Derive border/focus/success/warning/danger/disabled/hover tokens and measure real combinations. Initial colours are not a contrast certification. Aim for normal text 4.5:1, applicable large text/meaningful controls 3:1. Use dark text on a light purple button where needed. Status always has text/icon meaning beyond colour.

At most two locally hosted, licensed font families: primary sans, optional monospace for technical metadata. Keep weights limited, fallback stacks robust, and counters tabular. No required external font fetch for first render.

Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. Control radii about 10–12 px; panels 16–20 px. Avoid making every paragraph an isolated floating card. Emphasize alignment, hierarchy and breathing room.

### Responsive layout

- Maximum content width about 1280 px; reading prose about 68–72 characters.
- Mobile gutters 16–20 px; primary touch targets at least 44×44 px.
- Tablet gutters about 24 px; main workflow plus stacked optional inspector.
- Desktop split around a content-tested 1024 px breakpoint: approximately 58% task / 42% explanation.
- Navigation around 64–72 px high. Sticky UI never covers focused fields/anchors. Respect safe-area insets.
- Work at 320 CSS px and 200%/400% zoom. Allow table scrolling only in labelled regions, not whole-document overflow.
- Mobile: “Behind this step” accordion per stage; source inspector can become a full-height accessible sheet. Use `min-height: 100vh; min-height: 100dvh` where viewport filling is needed, allow content to grow/scroll, and account for safe-area padding and the onscreen keyboard. Dynamic units alone do not establish Safari compatibility.
- Skeleton/media dimensions reserve space. Loading fonts/video/results must not move the main CTA or active form field.

## 7. Motion, gestures and interaction contract

Motion explains state and relationships. It never delays data display, input acceptance, errors or navigation.

| Interaction | Normal motion | Reduced motion |
| --- | --- | --- |
| Hover/focus | 120–160 ms colour/border; optional 1–2 px elevation on fine pointer | Instant/short colour only |
| Press | 80–120 ms, scale no smaller than 0.98; immediate pending feedback | No scale |
| Route | 160–220 ms opacity, ≤6 px translation; stable navigation | Immediate or opacity ≤80 ms |
| Step | 180–240 ms; focus new heading after explicit advance | Immediate, same focus |
| Accordion | 160–220 ms, managed overflow | Immediate |
| Evidence selection | 120–180 ms highlight; visible relationships only | Static highlight |
| Result batch | Together, optional ≤30 ms stagger; total ≤240 ms | All immediately visible |
| Progress stage | Accent changes only after real event | Static state text |
| Dialog/sheet | 180–240 ms opacity/translation; focus trap | Immediate |
| Atmosphere | Static gradient/texture; brief optional hero entrance | Static |

Centralize easing/durations in `src/lib/motion/tokens.ts`. Prefer transform/opacity. Avoid large blur/filter animations, continuous particle effects, scroll hijacking, required parallax, custom cursors, repeated typewriter prose and animation of entire long tables.

### Gesture rules

1. PDF drag/drop supplements a standard file input. Prevent browser navigation on drop; validate count/type/size.
2. V1 sheets use explicit Close and Escape with accessible focus restoration. Defer drag-to-dismiss and custom gesture physics; natural touch scrolling must remain smooth. File drag/drop is retained.
3. No horizontal page-swipe gesture that conflicts with browser Back, selection or table scrolling.
4. Optional desktop pane resizing needs keyboard-accessible separator, min/max bounds and touch alternative; omit if unnecessary.
5. No hover-only information. Keyboard/touch open identical detail.
6. Background progress never steals focus. Announce major stages politely; actionable errors may announce assertively.
7. Auto-scroll only after explicit advance or when already following active progress. Never drag readers away from earlier evidence.
8. Cancelling animation does not cancel a request. Aborting HTTP does not mean backend cancellation.
9. Validate interrupted transitions, quick repeated input, resize, long content, unmount cleanup and reduced motion.
10. Test normal and reduced motion in the existing component/core browser flows. Keep a few interruption/focus regression cases; a separate animation suite and pixel-diff baselines are not V1 requirements. Inspect transitions visually as well.

## 8. State, privacy and failure handling

Suggested reducer states: `start`, `uploading`, `reviewing`, `confirming`, `ready`, `submitting`, `queued`, `running`, `results`, `recoverable_error`, `expired`. Freeze transitions in F01; implement in F12.

Keep editable draft, confirmed server profile/preferences, running task and inspected historical result separate. Track operation/profile/run IDs so stale responses cannot overwrite newer state. An old completed run may remain inspectable but must not replace the selected run automatically.

Authorization lives in a Secure HttpOnly SameSite cookie. Only nonsensitive display preferences belong in localStorage. No résumé, private evidence, token or task authority in public caches. Restore owned state from the server after reload.

| Failure/state | Required behaviour |
| --- | --- |
| Invalid or large PDF | Inline error; retain other values; no paid call |
| Extraction fails | Explain; offer pasted text; no invented evidence |
| Missing name | Focus explicit name field; do not infer filename |
| Lost confirmation response | Reconcile with same key/server state; no duplicate skills |
| Preference conflict | Preserve local edits, show server version, explicit reapply |
| Queue/quota limit | Safe explanation and Retry-After; retain profile |
| Polling disconnected | Last known stage/task retained; bounded reconnect |
| Provider unavailable | Honest error, retained inputs, deliberate replay option |
| Partial result | Show partial data and incomplete usage plainly |
| Review-only result | Show review bucket, not “no jobs found” |
| Successful empty result | Explain no eligible matches; allow refinement |
| Bad citation | “Source unavailable”; never guess |
| Expired session | Clear private caches; explain restart |
| Failed feedback | Revert optimistic state or mark unsaved; explicit retry |
| Data deletion | Pending until work drained/data lifecycle complete |

## 9. Verification framework

Commands below are implementation targets; inspect the checkout and prerequisite entries in `docs/frontend/PROGRESS.md` to learn which already exist. Commands are from repository root unless stated otherwise. Apply the section 1 lean-testing override to all examples and step gates: add compact/fail-fast flags, scope selectors, use 1–2 browser smoke flows per step, and run prior regression files once at the end. Case lists remain coverage requirements assigned to the appropriate test layer, with deep browser integration deferred to F19.

### Frontend scripts created in F02

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test:unit -- <test-path> --reporter=minimal --bail=1
npm --prefix frontend run test:e2e -- <spec-path> --reporter=line --max-failures=1
npm --prefix frontend run test:a11y
npm --prefix frontend run build
npm --prefix frontend run start
```

Nonwatch tests fail on absent requested files or zero matched tests. Browser scripts manage their own documented servers/ports. Pin browser versions through the Playwright package. Chromium desktop/mobile and reduced-motion coverage are mandatory. Firefox/WebKit CI projects and visual-diff/performance automation are optional additions, not local launch gates. Document browser installation separately; do not report optional checks as passed when unrun.

### Test layers

1. Contract validation and generated-type drift.
2. Unit/component behaviour and state transitions.
3. PostgreSQL integration: ownership, migrations, concurrency, transaction visibility.
4. Browser fixtures: controlled success/failure/mobile/motion states.
5. Real gateway/API/DB/worker browser integration with explicitly injected provider doubles.
6. Separate bounded real-provider smoke; no full benchmark rerun.
7. Manual visual, touch, keyboard and accessibility inspection.

New backend tests use `_web.py` suffix where practical. Do not assume no key means legacy tests skip: several intentionally require live calls. Select non-live regressions deliberately and report exclusions.

### Per-step completion

- Focused tests pass with meaningful assertions and zero errors, using the section 1 lean coverage allocation; no duplicated browser coverage for cases already proven at the correct lower layer.
- Relevant typecheck/lint/regressions pass; baseline failures are recorded.
- No dead callbacks, hidden production fixtures, unhandled rejection or console error.
- Tests state whether they used browser fixtures, provider doubles, real PostgreSQL or live Gemini.
- Unavailable tools/infrastructure block the relevant gate; do not weaken checks to make them pass.

## 10. Dependency map

| Step | Name | Prerequisites for completion |
| --- | --- | --- |
| F00 | Baseline audit | None |
| F01 | Contracts and acceptance fixtures | F00 |
| F02 | Frontend runtime/test foundation | F01 |
| F03 | Theme and responsive shell | F02 |
| F04 | Accessible controls/motion foundation | F03 |
| F05 | Sessions, ownership, migrations | F01 |
| F06 | Profile restoration/evidence storage | F05 |
| F07 | Durable tasks/idempotency | F05, F06 |
| F08 | Worker/progress/spending controls | F07 |
| F09 | Gateway/typed client | F02, F06 |
| F10 | Input and evidence review | F04, F09, F06 |
| F11 | General preference editor | F04, F09, F06 |
| F12 | Workspace/state/progress | F10, F11, F08 |
| F13 | Results/evidence inspector | F04, F09, F06, F12 |
| F14 | Evaluation data export | F01 |
| F15 | Evaluation page | F04, F14 |
| F16 | Recorded walkthrough | F04, F13 |
| F17 | Overview/product story | F04, F14, F15, F16 |
| F18 | About/résumé/media | F04 |
| F19 | Full real-API browser journey | F08–F18 |
| F20 | Final motion/gesture polish | F19 |
| F21 | Accessibility/browser/performance | F20 |
| F22 | Deployment packaging | F08, F09, F19 |
| F23 | Release regression/live smoke | F21, F22 |
| F24 | Gradio retirement/handoff | F23 |

Independent workstreams after contracts: F02–F04, F05–F08, and F14. Content/page work can develop against approved fixtures while backend integration is pending. Completion still requires listed dependencies. Shared-file integration changes are serialized; independence is achieved through interfaces, not duplicate implementations.

## 11. Release-ready definition

- Four routes work with direct navigation and meaningful loading/empty/error states.
- Sample or personal input → review → preferences → search → exact evidence → refinement → reload → feedback works.
- Fresh execution, recorded/illustrative walkthrough and unavailable live listings remain distinct.
- Timeline reflects actual committed execution, not elapsed-time simulation.
- Another session cannot read/change private data; no legacy-route bypass.
- No secrets or private input in browser bundles, public content, telemetry or logs.
- Evaluation numbers and qualifications match source artifacts.
- Dark theme works under browser light/dark preference; reduced motion/forced colours remain usable.
- Browser/integration gates pass; live-provider results are separately verified or explicitly blocked.
- Public publishing happens only when authorized; prepare a concrete staging/build result first.

---

## F00 — Audit the baseline

**Dependencies:** None.  
**Deliverable:** verified inventory and explicit assumptions, not application changes.

**Read:** this plan, applicable instructions, blueprint context blocks, API/main, core schemas/models, config, Gradio, packaging, evaluation report/data, manifests and test conventions.

**Owned files:** `docs/frontend/baseline.md`, the F00 entry appended to `docs/frontend/PROGRESS.md`.

### Implementation

1. Record branch/commit and dirty filenames with read-only Git commands; preserve all user changes.
2. Inventory Python/uv, Node/npm, Docker/Compose and browser availability/version. Never install local PostgreSQL.
3. Map real routes to DTOs, limits, errors and transaction boundaries; compare section 3.
4. Verify fixture/report/source filenames, current evaluation flags and hashes without printing private data.
5. Identify all tests with live calls; create an explicit safe regression selection.
6. Confirm evidence filtering on confirmation, empty allowlists and geographical scope.
7. Record config-versus-Compose model drift and the exact models/configuration hashes in existing evaluation runs. Current approved chat choice is `gemini-3.5-flash-lite` for both roles; Compose must not restore `gemini-3.8-flash` incidentally. F22 aligns deployment, preserving recorded run provenance. A later deliberate model change requires separate benchmark grouping/artifacts, not appending incompatible runs to one report. Record the existing `spawn` search helper and its child lifecycle as a reusable component.
8. Inventory available approved résumé/video/project content; missing assets are dependencies, not permission to invent.

### Verification gate

```bash
git diff --check
uv run pytest tests/test_contracts.py
```

Manually cross-check inventory against source. If prerequisites are unavailable, document the blocker. No test of Markdown wording is needed.

**Done when:** contracts, supported capabilities, test modes and content availability have explicit status, with no application code modified.

## F01 — Freeze contracts and acceptance fixtures

**Dependencies:** F00.  
**Deliverable:** stable module interfaces that enable independent implementation.

**Owned files:** `app/web/__init__.py`, `app/web/contracts.py`, `docs/frontend/api-contract.md`, `docs/frontend/web-contract.generated.json`, `docs/frontend/state-transitions.md`, `docs/frontend/acceptance-matrix.md`, `tests/fixtures/web/*`, `tests/test_contracts_web.py`, `scripts/export_web_contracts.py`, F01 progress entry.

### Implementation

1. Define strict web DTOs for capabilities/errors/session/tasks/events/evidence/source mode/execution mode/evaluation/replay. Preserve core schemas.
2. Freeze methods, status codes, idempotency, ownership, expiry, deletion, pagination, version conflict and capacity behaviour.
3. Define exact web-to-legacy mapping, especially task terminal states.
4. Write reducer transition table covering prerequisites, pending work, restoration, navigation, stale responses and unsaved changes.
5. Create fictional fixtures: valid/sample profile; pass/unknown/reject; missing citation; empty/partial/failure; version conflict; interrupted task.
6. Include long Unicode and malicious markup as inert text, source IDs using actual patterns, exact source excerpts and self-reported skills.
7. Freeze separate source and execution modes. Illustrative, recorded-real and fresh-real cannot collapse to a single live label.
8. Specify 202 deletion-pending and restricted deletion-status receipt semantics; normal revoked-session credentials never regain data access. Freeze extraction outcome reconciliation and readiness gates.
9. Build deterministic contract export/check to `docs/frontend/web-contract.generated.json`; validate fixtures in Python. This initial artifact describes proposed web DTOs. Once routes exist, compare it to actual FastAPI OpenAPI in F09/F23; do not treat a hand-authored route specification as runtime proof.

### Verification gate

```bash
uv run pytest tests/test_contracts_web.py tests/test_contracts.py
uv run python scripts/export_web_contracts.py
uv run python scripts/export_web_contracts.py --check
git diff --check
```

Reject unknown enums, malformed IDs, private event fields, contradictory task states, missing provenance and nonfinite metrics. Assert established field names/types unchanged.

**Done when:** each module can consume a validated fixture without inventing transport fields; planned routes are labelled as planned.

## F02 — Create the frontend runtime and test foundation

**Dependencies:** F01.  
**Deliverable:** reproducible app package and useful test infrastructure.

**Owned files:** `frontend/package.json`, lockfile, `.node-version`, TypeScript/Next/ESLint/Vitest/Playwright configs, app root layout/page/not-found/error/global-error, initial `/demo`, `/evaluation`, `/about` route placeholders, `src/lib/api/generated/*`, `tests/setup/*`, `tests/unit/foundation.test.tsx`, `tests/e2e/foundation.spec.ts`, `.gitignore` frontend entries, `docs/frontend/setup.md`, F02 progress entry.

### Implementation

1. Check current official framework/runtime compatibility and security advisories; pin a supported stable patch and commit the lockfile. Do not hardcode 16.5.0 based on the reviewed third-party text: an official v16.5.1 tag already existed on December 7, while the December 15 notice did not specify its eventual patch number. Recheck published versions/advisories at implementation and before public deployment; a version bump still requires focused regressions. Record Node compatibility and sources.
2. Enable strict TypeScript, import aliases and consistent linting. No unchecked `any` at API boundaries.
3. Create section 9 scripts; wrong/missing tests must fail instead of reporting success with zero tests.
4. Add four minimal accessible route placeholders; no fake callbacks or polished functionality yet.
5. Generate API types from frozen contract artifact and add drift check.
6. Fixture browser harness denies unexpected network calls. Production fixture mode must not be activated by a public parameter/header.
7. Configure mandatory Chromium desktop, mobile viewport and reduced-motion projects. Firefox/WebKit may be opt-in projects on compatible CI hosts; do not require unavailable Zorin OS browser dependencies for the local gate. Chromium mobile emulation is not Safari verification. Document installation and each untested engine honestly.
8. Install/build must not require DB, Gemini key or external fonts.

### Verification gate

```bash
npm --prefix frontend ci
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test:unit -- tests/unit/foundation.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/foundation.spec.ts
npm --prefix frontend run build
```

Test direct routes, 404, intentional error boundary and rejection of fixture activation outside test runtime. Validate the harness catches an intentionally failing assertion, then restore it.

**Done when:** clean install/production build work without backend availability and test infrastructure fails honestly.

## F03 — Implement the dark-purple responsive shell

**Dependencies:** F02.  
**Deliverable:** consistent theme, typography and navigation.

**Owned files:** `src/styles/*`, `src/components/layout/*`, `src/app/layout.tsx`, `public/fonts/*`, `src/content/navigation.ts`, `tests/e2e/theme-shell.spec.ts`, `tests/unit/navigation.test.tsx`, F03 progress entry; all frontend paths under `frontend/`.

### Implementation

1. Implement tokens, first-render dark background/native colour scheme and measured contrast combinations.
2. Use licensed local fonts and robust fallbacks.
3. Build desktop/mobile navigation with current-route indication, skip link, visible focus and footer.
4. Place session/query/workflow providers at stable layout boundaries; route transitions must not reset them.
5. Style native inputs, selects, autofill, text selection, code and tables explicitly.
6. Add useful metadata/titles; determine active page from URL, not click history.
7. Check 320/390/768/1024/1440 px, safe areas and zoom; no sticky overlap.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/navigation.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/theme-shell.spec.ts
npm --prefix frontend run lint
npm --prefix frontend run typecheck
```

Assert dark tokens under both browser preferences, no white first frame, keyboard menu focus restoration, active route after refresh and no unintended document overflow. Manually inspect native controls and forced colours.

**Done when:** the shell is readable and stable before hydration on all target layouts.

## F04 — Build accessible primitives and motion foundations

**Dependencies:** F03.  
**Deliverable:** reusable interactions with tested keyboard/touch/motion behaviour.

**Owned files:** `frontend/src/components/ui/*`, `frontend/src/lib/motion/*`, `frontend/tests/unit/primitives.test.tsx`, `frontend/tests/e2e/primitives.spec.ts`, F04 progress entry.

### Implementation

1. Build only needed primitives: button, labelled field/input/textarea, checkbox/toggle, select, tags, badge, accordion, dialog/sheet, popover, skeleton, inline error, empty state, table region.
2. Associate labels/descriptions/errors correctly; visual toggle styling retains correct semantics.
3. Dialogs need title, trap, Escape, explicit close, restored focus and restored body scroll.
4. Tags need labelled removal, deduplication, deliberate Enter/Backspace behaviour and IME-safe input.
5. Centralize motion durations/easing/reduced-motion/presence cleanup; data state remains separate.
6. Announce meaningful changes, not every counter tick.
7. Use standard sheet/dialog close controls. Defer drag-to-dismiss physics; preserve natural scrolling and file drag/drop.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/primitives.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/primitives.spec.ts
npm --prefix frontend run typecheck
```

Test keyboard, repeated open/close, long content, pending/disabled state, IME, scroll versus dismiss, Escape mid-transition, reduced motion and focus never behind hidden elements. Test showcase stays test-only.

**Done when:** feature modules reuse controls without rewriting focus or animation lifecycle logic.

## F05 — Add sessions, ownership and standard Alembic migrations

**Dependencies:** F01.  
**Deliverable:** visitor isolation and a safe migration path for both existing and empty databases.

**Owned files:** `app/db/web_models.py`, `app/web/{router,dependencies,session_routes}.py`, `app/services/web_sessions.py`, `alembic.ini`, `alembic/{env.py,script.py.mako,versions/*}`, `scripts/check_db_baseline.py`, `docs/frontend/database-migrations.md`, `pyproject.toml`/`uv.lock` (Alembic dependency only), `tests/test_sessions_web.py`, `tests/test_migrations_web.py`, `app/main.py` (registration, service protection and migration readiness), `app/db/session.py` (only if audited startup creates tables there), `app/config.py` (web settings only), `tests/test_api_endpoints.py` (route inventory only), F05 progress entry.

### Implementation

1. Add hashed opaque sessions and profile ownership, expiry, revocation and deletion state. Return raw session tokens only to the trusted Node gateway; independently authorize resource operations in Python.
2. Protect production private routes with internal-service authentication. Legacy API/docs must not bypass session ownership through public ingress. Preserve explicit local-test configuration and synchronous DB contracts.
3. Add Alembic using `uv add alembic` if absent. Use its standard version table and reviewed linear revisions; do not build `scripts/web_db_migrate.py`, a custom migration ledger or migration advisory-lock engine. Deployment runs one migration job before API/worker startup; concurrent deploy migration jobs are disallowed operationally, not assumed safe by Alembic.
4. Inspect actual Phase 1 tables, columns, foreign keys, indexes (including custom/partial/vector indexes), constraints, enums/defaults and required pgvector extension. The expected eight-table count is a baseline clue, not sufficient proof of schema equivalence. Record a schema manifest and a read-only checker; redact connection credentials.
5. Create revision ID `core_baseline` representing the pre-web schema. Its upgrade creates that schema on an empty database, with reviewed DDL independent of changing current ORM definitions. Then create `web_sessions_v1` with `down_revision = "core_baseline"` that adds only session/ownership web structures. Subsequent steps append revisions; do not rewrite an applied revision.
6. Existing database adoption: back up first, stop schema-changing startup scripts, run the baseline checker, and stamp **only `core_baseline`** after equivalence is verified. Then `upgrade head` creates the new web tables. Stamping records revision state; it does not execute schema changes. Never stamp `head` on an eight-table database when head includes absent web tables. Never run the baseline CREATE migration directly against already-existing tables.
7. Fresh database: provision PostgreSQL/pgvector prerequisites, then run `upgrade head` without stamping. Do not generate an empty baseline against an already-populated dev DB and assume it can bootstrap a clean DB. Do not import current `Base.metadata.create_all()` inside an immutable baseline revision.
8. A drifted, partially initialized or already-partly-migrated database must stop with a diagnostic and explicit repair path. Never swallow `relation already exists`, auto-stamp unknown state, drop existing data or use `CREATE TABLE IF NOT EXISTS` as a substitute for schema verification.
9. Production startup performs readiness/version checks, not `create_all()` or implicit migrations. Audit existing initialization/bootstrap callsites before changing them; preserve explicitly isolated legacy-test setup where needed. Review autogenerate output so excluded core models cannot produce accidental DROP statements. An unrelated initialization file needing edits requires a documented ownership amendment first.
10. Add configurable retention (initially e.g. 24 hours), revoke new access immediately and expose deletion state. Define a small `SessionWorkLifecycle` interface injected at application composition, avoiding imports from future task/worker modules. In F05 a no-work implementation is valid only while paid work/tasks are disabled. It must never be the production fallback once work is enabled; F07 wires queued cancellation and F08 completes running-work shutdown and cleanup. Never delete evidence while an admitted operation can still publish it.
11. Cleanup removes only owned private data, preserving shared corpus/evaluation artifacts. Update route inventory explicitly, retaining legacy/synchronous checks.

### Verification gate

```bash
docker compose up -d db
uv run pytest tests/test_sessions_web.py tests/test_migrations_web.py tests/test_api_endpoints.py
uv run ruff check app/web app/services/web_sessions.py app/db/web_models.py alembic scripts/check_db_baseline.py
```

The migration tests use disposable PostgreSQL databases/schemas and exercise both paths with real DDL. They must verify:

- Empty schema → `upgrade head` → all expected core/web structures and exactly one Alembic head.
- Legacy eight-table schema seeded with sentinel rows → checker → stamp baseline → upgrade → original rows, references and indexes preserved; no duplicate-table error.
- Second `upgrade head` is a no-op; adding the next web revision applies only that delta.
- Wrong/missing column, index or extension produces a clear preflight failure, not automatic stamping.
- Stamp alone creates no web tables; accidentally stamping head is not an adoption shortcut.
- No production startup or separate worker invokes migrations concurrently; old core API contracts still pass.
- Two-session isolation, expired/revoked token, forged service header, deletion with no work and failure to enable paid mode with the no-work lifecycle adapter.

Commands for the future operator, after selecting and backing up the intended database (not commands to run automatically while editing this plan):

```bash
# Existing legacy schema only; checker must succeed first.
uv run python scripts/check_db_baseline.py --expected core_baseline
uv run alembic stamp core_baseline
uv run alembic upgrade head
uv run alembic current
# Empty database instead: provision extension prerequisites, then upgrade head only.
```

Document exact connection configuration without putting credentials in shell history or output. Do not stamp any already-versioned database back to the baseline.

**Done when:** both migration paths pass without data loss, ownership is enforced, and full active-work deletion is explicitly pending F08.

## F06 — Add profile restoration, capabilities and evidence storage

**Dependencies:** F05.  
**Deliverable:** real profile reads and immutable evidence sources for the inspector.

**Owned files:** `app/web/{profile_routes,search_routes,evidence_routes,capability_routes}.py`, `app/services/{web_profiles,web_evidence,web_capabilities}.py`, `app/db/web_models.py` (snapshots), `alembic/versions/*` (next additive revision), web router registration, `app/config.py` and `app/main.py` (web upload limits only), `tests/test_profiles_web.py`, `tests/test_evidence_web.py`, `tests/test_capabilities_web.py`, F06 progress entry.

### Implementation

1. Wrap existing profile creation/confirmation/preferences through authorization; preserve validation/transactions. Add owned profile/current-preference reads.
2. If reuse needs extraction of a legacy handler's logic, document that narrow shared edit and its regressions. Do not invoke HTTP handlers with invented dependency objects or duplicate business rules.
3. Expose a bounded owned extracted-text preview with available/truncated flags. Never put it in trace/events/caches. No page-coordinate highlighting without real positional data.
4. Clone an approved fictional sample with fresh profile/evidence IDs per session, with no model calls. Do not publish the user's private résumé as the sample.
5. Capabilities come from source limits and supported normalizer vocabulary. At inspection cities were Bengaluru, Delhi, Hyderabad, Pune, Mumbai, Chennai, San Francisco, New York, Toronto and Vancouver. Use one maintained source; do not fork this list in JavaScript.
6. Add immutable snapshot storage and capture/read services. F08 captures the actual hydrated graph inputs; until then snapshots created in tests are explicit fixtures.
7. Implement authorized web result and redacted-trace GET adapters in `search_routes.py`, reusing existing result/trace semantics without bypassing session ownership. The evidence endpoint returns run-pinned excerpts, versions, source hashes/capture times and missing-reference diagnostics. No unauthorized global job lookup. Test all three read surfaces independently, including nonowner access.
8. Old snapshots must survive preference changes and current job-text updates. If a snapshot is absent, return unavailable; never synthesize historical evidence from current rows.
9. Private routes are no-store. All extracted text is inert. Evidence rejection/addition is supported; arbitrary extracted-fact editing remains absent.
10. Implement section 5 web file/request limits, exported capability values and bounded parsing interface. Fresh personal extraction is unavailable until F07/F08 provide idempotency, quotas, true execution deadlines and lifecycle draining. F06 tests use explicit doubles; sample cloning remains usable. Never advertise an unguarded endpoint as production-ready.

### Verification gate

```bash
uv run pytest tests/test_profiles_web.py tests/test_evidence_web.py tests/test_capabilities_web.py
uv run pytest tests/test_profile_and_memory.py -k 'not live'
uv run pytest tests/test_sessions_web.py tests/test_migrations_web.py
```

Test owned restoration after a new client/process, unique sample identities, input exclusivity/limits, confirmation conflicts, preview truncation and ownership, unchanged historical snapshots after job changes, bad citations, no private data in sample, and unchanged empty-allowlist semantics.

**Done when:** profile/review/inspector components have real data endpoints. Automatic graph snapshot capture is explicitly pending F08.

## F07 — Implement durable tasks and mutation idempotency

**Dependencies:** F05, F06.  
**Deliverable:** fast durable submission and recovery independent of the browser.

**Owned files:** `app/services/{web_tasks,web_idempotency}.py`, `app/web/{task_routes,feedback_routes,mutation_guard}.py`, web models/migrations for tasks/events/idempotency, web router, profile-route mutation guard integration, session lifecycle queued-task adapter wiring, `tests/test_tasks_web.py`, `tests/test_idempotency_web.py`, F07 progress entry.

### Implementation

1. Add tasks linked to session/profile/run/idempotency, source mode, pinned inputs/versions, deadline, worker-instance ID, start/finish timestamps, cancellation, safe errors and terminal state. Enforce per-task event-sequence uniqueness.
2. Lock/check the owned confirmed profile and active preferences; atomically create run/task with immutable input snapshot. Persist before returning 202.
3. Reject unavailable source, invalid variant/timeout, expired session or unconfirmed profile before any paid work.
4. Use DB uniqueness for session + operation + key and an atomic queued-to-running claim, e.g. `FOR UPDATE SKIP LOCKED`. Production uses one worker; concurrent-claim tests still prove a task cannot be claimed twice. Store request digest and response/task identity. A lightweight shared idempotency table can cover non-task mutations; a single global key column cannot enforce the full contract.
5. Initially allow one queued/running task per anonymous session. Return existing-work/busy details rather than duplicate execution. Global capacity remains configurable.
6. Implement bounded ordered event pagination; GET never starts or advances model work.
7. Apply idempotency to upload, sample clone, confirmation, preference updates and feedback. Implement/register the authorized web feedback adapter using existing returned-job validation. Preserve response-loss retry identity and reject key/body conflicts.
8. Implement queued cancellation and running cancellation request through the F05 lifecycle interface. Transactionally revoke/block new admissions before queuing cancellation. The no-work adapter must now fail closed; F08 confirms actual process termination. Full public paid mode remains unavailable until then.
9. Unstarted queued work may safely be claimed. A task whose worker died after starting cannot automatically repeat potentially billed requests; stop/reconcile the previous worker, record indeterminate failure, require explicit retry. Do not implement automatic lease-expiry reassignment in V1.
10. Document row-lock order and keep transactions short. Do not hold a task-claim lock while waiting for Gemini.

### Verification gate

```bash
uv run pytest tests/test_tasks_web.py tests/test_idempotency_web.py tests/test_migrations_web.py
uv run pytest tests/test_profiles_web.py tests/test_sessions_web.py
```

Real PostgreSQL concurrency cases: same key at once creates one run/task; different body conflicts; concurrent claim attempts cannot claim the same task; cross-session reads/cancel denied; repeated cancel stable; response loss returns same ID; later preference edits leave queued inputs pinned; bad cursor rejected; terminal task never reopens.

**Done when:** submission is durable and duplicate-safe. Fake-worker tests here are not proof of real-agent execution.

## F08 — Connect bounded execution, committed progress, quotas and deletion

**Dependencies:** F07.  
**Deliverable:** one observable search worker, safely bounded extraction and complete private-data lifecycle.

**Owned files:** `app/workers/{__init__,web_worker}.py`, `app/services/{web_execution,web_progress,web_limits}.py`, `app/services/web_capabilities.py`, `app/web/profile_routes.py` (extraction admission/deadline integration), session lifecycle composition and `app/services/web_sessions.py`/`app/web/session_routes.py` (full draining/deletion), `app/agents/graph.py` (optional observer/snapshot hooks), `app/api/routes.py` (narrow shared isolation helper extraction only), web config/models and `alembic/versions/*` for quota/operation metadata, `tests/test_worker_web.py`, `tests/test_progress_web.py`, `tests/test_limits_web.py`, `tests/test_deletion_web.py`, `tests/test_extraction_deadline_web.py`, F08 progress entry.

### Implementation

1. Reuse the existing isolated search path: `app/api/routes.py` already uses `multiprocessing.get_context("spawn")`. A top-level importable child entrypoint accepts picklable configuration/IDs/state and constructs its own engine/session/provider. Never pass live SQLAlchemy sessions, closures or lambdas. Do not switch to fork to make test monkeypatches work.
2. A single persistent worker takes the dedicated session advisory ownership lock described in section 4, claims one task, commits its claim and runs the pinned graph in a child. Use short transactions and no renewable task leases/heartbeat reassignment. Worker readiness can report a simple last-poll timestamp without becoming a lease scheduler. Loss of the ownership connection stops admission and child execution.
3. Preserve bounded provider attempts and existing hard search timeout. Terminate and join children on cancel/deadline, close pipes/connections, and use the deployment's container/process supervision to stop descendants on parent death. Test abrupt parent death, not only graceful exit. V1 uses stop-before-start worker deployment; no new worker reconciles interrupted work while an old process can still publish. Local process shutdown does not prove remote inference was cancelled or unbilled.
4. Final persistence must atomically check the task is still owned/running, cancellation has not won, and the session permits writes. Serialize this check with cancellation/deletion using documented row-lock order; a Python status check followed by an unconditional commit is insufficient. Result and terminal transition commit together. Late callbacks cannot resurrect deleted profiles or overwrite terminal tasks. Reconcile interrupted paid tasks as indeterminate/failed; require explicit retry with a new key.
5. Add optional graph observer/snapshot hooks; legacy behaviour remains unchanged. Emit actual stages and the bounded correction attempt. Capture actual hydrated evidence/job/constraint inputs before matching. Do not manufacture retrieval sub-stages when only a combined boundary is observable.
6. Persist progress in a separate short-lived DB session and commit each bounded event promptly. Parent task/run must already be committed; event writes must not wait on locks held for the model call. Allocate per-task event sequence safely. Another connection must read a stage while execution is blocked later. Last-commit legacy trace polling is not sufficient. Define an explicit degraded-observability failure/status rather than invented success.
7. Replace custom estimated-dollar reservations with a small persistent atomic quota table. Admission checks and increments global UTC-day and session/trusted-IP operation counters in one transaction; quota consumption and idempotency registration must be one admission decision. Track extraction and search separately, with configurable conservative defaults, one active search, bounded queue and a separate global extraction-concurrency slot. Duplicate same-key retries consume neither another quota unit nor another call. Session deletion/cookie reset must not reset global limits. Trust forwarding headers only from configured ingress; IP quotas are supplemental because shared networks and rotating clients exist.
8. Bound PDF/text/render resources, provider input/output tokens, retries, wall time, candidate pool and model calls (existing max 8 per search). Include embeddings and extraction in operating limits. Reuse existing usage receipts; missing usage stays unknown and consumed admission counts are not automatically refunded on ambiguous failure. Count quotas are not an exact currency ceiling; document conservative worst-case assumptions, provider-account limits where supported, monitoring and a fresh-mode kill switch. No bespoke spend ledger in V1.
9. Guard synchronous profile extraction with durable admitted-operation identity/idempotency before starting its bounded spawn child. Child parses/calls provider; persistence is controlled by the lifecycle guard so timeout/deletion prevents a late profile write. Use an actual server deadline and shorter per-provider attempts; leave shutdown/serialization margin in the outer deadline chain. On client disconnect, retain operation identity/outcome and never auto-resubmit. Restore or reconcile same-key retries; missing/uncertain receipts never mean free work.
10. Complete session deletion here, before F12 uses it: revoke/block all admissions in a short transaction; persist cancellation for search and extraction operations; release locks; terminate/wait for owned processes or mark deletion pending; then transactionally remove owned content after guards prevent new writes. Never hold database locks while waiting for a child that may need them. Completion requires no active writer and no owned content. Preserve shared corpus and minimal documented noncontent quota/accounting. A restart resumes pending cleanup rather than losing it.
11. For pending deletion return 202 and a bounded status mechanism defined in F01, e.g. a separate restricted HttpOnly deletion receipt permitting only status reads; the revoked session cannot read private data. Clear private UI caches immediately. Report completion only after actual removal, and clear the deletion receipt then. Do not retain normal session privileges merely to poll deletion. Test repeated delete/status after a lost response.
12. Fail fresh-mode readiness if ownership, quotas, deadlines, deletion adapters, valid provider configuration or required accounting configuration are missing. Providers for spawn tests are top-level server-side factories in test-only builds/configuration; never unrestricted module paths from requests. Remove real credentials and deny outbound provider traffic in deterministic subprocess tests. Preserve approved model IDs, prompts, thinking levels, candidate/correction bounds and deterministic gates.

### Verification gate

```bash
uv run pytest tests/test_worker_web.py tests/test_progress_web.py tests/test_limits_web.py tests/test_deletion_web.py tests/test_extraction_deadline_web.py
uv run pytest tests/test_orchestration_and_baselines.py tests/test_api_endpoints.py
uv run pytest tests/test_verification_agent.py -k 'not live'
uv run pytest tests/test_tasks_web.py tests/test_evidence_web.py tests/test_profiles_web.py
```

Use real PostgreSQL and actual spawned subprocesses with deterministic, network-denied providers. Prove progress is visible from a second connection before completion. Test second-worker rejection, ownership-connection loss, restart recovery, parent/child crash, duplicate completion, timeout during parsing/provider retry, ignored thread/fetch cancellation, queued/running cancellation and completion races. Assert child PIDs are reaped and no late result/profile appears.

Race concurrent quota admissions at the last available slot; test UTC rollover, restart persistence, same-key replay, cookie-reset/global cap, unknown usage, extraction concurrency and disabled-provider state. Test deletion during queued search, running search, upload extraction, confirmation and final commit; repeated deletion, pending status with revoked normal access, cleanup restart, lock-order safety and shared-data preservation. Spawn mocks must never call the real provider. Gates with unavailable infrastructure are blocked, not passed.

**Done when:** events are truly committed during execution, local execution is bounded, stale writes are impossible under the documented single-worker topology, quota/deletion races pass, and personal extraction can be enabled honestly. Live quality remains separate F23 work.

## F09 — Build the gateway and typed client

**Dependencies:** F02, F06, frozen F01 contracts. Task/deadline calls may use fixtures pending F08; full end-to-end verification is F19.  
**Deliverable:** one secure browser-to-backend boundary.

**Owned files:** `frontend/src/app/api/cm/*`, `src/lib/server/*`, `src/lib/api/{client,errors,schemas,queries,mutations}.*`, generated types, `tests/unit/api-client.test.ts`, `tests/unit/gateway.test.ts`, `tests/e2e/gateway.spec.ts`, F09 progress entry; paths after the first are also under `frontend/`.

### Implementation

1. Read private origin/service credential in server-only modules. No `NEXT_PUBLIC_` secret and no arbitrary upstream URL.
2. Set/clear Secure HttpOnly SameSite cookie with correct expiry/path. HTTP development exceptions cannot apply in production.
3. Validate mutation Origin and use CSRF defence where required. Ignore/strip browser-supplied service/session/ownership headers.
4. Fixed method/path allowlist; reject traversal, absolute URL, unexpected redirect and unbounded payload. Multipart forwarding preserves boundaries; no upload file in public directories.
5. No-store on all private responses and server fetches; no Next/CDN cache of personal content.
6. Parse DTOs, preserve safe request IDs, normalize errors and never display raw upstream exception payloads.
7. Bounded backoff/jitter for GET; same-key-only mutation transport retry. Stop polling terminal/expired tasks; resume visible tabs without reposting searches.
8. Implement the section 5 file/body limit and timeout contract. Enforce streamed total size even without Content-Length, forward multipart boundaries correctly and do not auto-retry paid POST on timeout. Test representative backend 40 s / gateway 50 s / outer 60 s limits only after verifying host upload/request budgets; deadline ordering does not cancel synchronous Python. F08 must supply actual termination/persistence guards. Do not rely on experimental `proxyClientMaxBodySize` as a Route Handler upload cap: it applies to Next Proxy buffering. Vercel default 4.5 MB request limits are deployment-specific (an opt-in larger-body beta exists), not a reason to add a platform dependency. Revise F01 if extraction must become asynchronous.
9. Handle session-creation races and cookie identity changes; clear prior private query cache. Never render a previous session's cached profile.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/api-client.test.ts tests/unit/gateway.test.ts
npm --prefix frontend run test:e2e -- tests/e2e/gateway.spec.ts
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Test malformed JSON, 413/415/422/409/429/502/503/504, body/key conflict, response loss, expired session, forged headers, cross-origin mutation, traversal, timeout/abort, cookie flags and cache headers. Include an exactly-at-limit PDF with allowed metadata, oversized fields, missing/false Content-Length, early 413 with zero provider calls, same-key retry after gateway timeout, no late profile after server deadline, deletion-status-only cookie and stale capability/gateway configuration rejection. Scan browser artifacts for a sentinel test credential, never print an actual secret.

**Done when:** feature modules share a typed, bounded client and cannot accidentally call Gemini or arbitrary private routes.

## F10 — Build profile input and evidence review

**Dependencies:** F04, F09, F06. Fixture development can begin before real integration.  
**Deliverable:** honest draft creation and review.

**Owned files:** `frontend/src/features/profile/*`, `tests/unit/profile.test.tsx`, `tests/e2e/profile.spec.ts`, relevant synthetic fixtures, F10 progress entry.

### Implementation

1. Offer sample, PDF and pasted-text options; explicit name input. Never infer name from filename.
2. Picker/drop zone validates capability-derived size/type/count; clear/replacement supported. Server remains authoritative.
3. Before upload explain actual processing/retention concisely. Do not claim local-only parsing when text/images may be sent to Gemini.
4. Submit once with stable key; retain entered name/text on recoverable failure. Parsing progress is indeterminate unless genuine stages exist.
5. Show real extraction preview only when provided, including truncation. Optional local PDF preview uses object URLs revoked on replacement/unmount.
6. Evidence shows skill, exact excerpt and provenance. Visitors can include/exclude extracted evidence and add labelled self-reported statements.
7. Do not draw unsupported edit pencils. A correction can exclude a bad extracted claim and add a self-reported replacement, or replace the draft.
8. Scanned/locked/document failures offer pasted text without reusing stale prior evidence.
9. Feature components expose data/callbacks; global workflow belongs to F12.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/profile.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/profile.spec.ts
uv run pytest tests/test_profiles_web.py
```

Cases: sample/text/PDF, zero bytes/oversize/wrong MIME/multiple drops, missing name, locked failure, huge text, markup rendered as text, duplicate added skill, exclusions, late upload response after replacement, double click, retry, keyboard/touch picker and object-URL cleanup. Integration asserts actual stored evidence with explicit provider doubles.

**Done when:** draft creation/review works without duplicate extraction, false provenance or unsupported controls.

## F11 — Build the general preference editor

**Dependencies:** F04, F09, F06.  
**Deliverable:** explicit supported constraints without special-case demo buttons.

**Owned files:** `frontend/src/features/preferences/*`, `tests/unit/preferences.test.tsx`, `tests/e2e/preferences.spec.ts`, F11 progress entry.

### Implementation

1. Implement section 5 mapping; visually separate hard requirements from preferences.
2. Cities/scope derive from capabilities. Canonicalize supported aliases; do not drop unknown locations or relax constraints.
3. Require at least one mode and an office city for hybrid/onsite. Empty cities are valid for remote-only, not anywhere.
4. Experience label describes maximum experience a listing may require, not the user's personal experience claim.
5. Explain remote-India scope and disabling that requirement. No unsupported worldwide-residence picker.
6. Show all initial defaults for review. Sample defaults are labelled; personal uploads cannot silently inherit Bengaluru/student preferences from Gradio.
7. Separate editable draft from submitted preference snapshot; initial confirmation saves facts/preferences together.
8. Later saves require expected version. On 409 show refreshed server version while retaining local edits for explicit reconciliation.
9. While a run is active, either stage edits without saving or clearly preserve the active run's pinned version. Never relabel old results with new preferences.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/preferences.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/preferences.spec.ts
uv run pytest tests/test_profiles_web.py tests/test_capabilities_web.py
```

Test remote-only, hybrid without city, multiple/alias/unsupported cities, no modes, 0/decimal/negative/nonfinite experience, duplicate skills/roles, excluded keywords, explicit defaults, concurrent-tab conflict, reload persistence, pinned old run and failed save preserving edits.

**Done when:** controls accurately represent backend semantics and support general editing within the advertised scope.

## F12 — Compose the guided workspace and actual progress

**Dependencies:** F10, F11, F08; gateway F09 is already required.  
**Deliverable:** complete recoverable workflow state and live timeline.

**Owned files:** `frontend/src/features/workspace/*`, `src/app/demo/{page,loading,error}.tsx`, `tests/unit/workspace-state.test.ts`, `tests/unit/progress-events.test.ts`, `tests/e2e/workspace.spec.ts`, F12 progress entry.

### Implementation

1. Implement frozen reducer; keep editable drafts, confirmed state, running task and inspected historical run separate.
2. Compose input → review → preferences → query → results. Prior-stage inspection retains state and never submits on panel opening.
3. Desktop split panes; mobile stage summary and behind-the-scenes accordion. Technical depth is expandable, not required reading.
4. Synthetic source works; live listings remain unavailable and emit no request. Replay choice is separate and never submits private user input.
5. Multi-agent default; alternative variants under advanced control. Selecting a variant does not run all three.
6. Start one task, restore its identity from session state and poll status/events. Initial active interval around one second, bounded backoff on errors, Retry-After respected, reduced background polling. Record exact chosen values.
7. De-duplicate/order events by task/sequence. Show actual correction attempts. No elapsed-time stage completion.
8. Show queue time and elapsed execution separately; no invented ETA/percentage.
9. Reload/reconnect restores existing task and missing events, never reposts it. Navigation doesn't mount multiple polling loops.
10. Show Cancelling until confirmed terminal state. Preserve actual partial/failure information; aborting browser fetch is not cancellation.
11. Reset/delete/expiry clears private query caches, draft state and local previews on session change.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/workspace-state.test.ts tests/unit/progress-events.test.ts
npm --prefix frontend run test:e2e -- tests/e2e/workspace.spec.ts
uv run pytest tests/test_tasks_web.py tests/test_progress_web.py
```

Test valid/invalid transitions, double submit, remount, navigation, queued/running reload, out-of-order/duplicate events, correction, slow service, disconnect, stopped terminal polling, cancel race, expiry, old response after new input, focus stability and zero requests from unavailable source.

**Done when:** the guided UI represents actual execution and survives navigation/network interruption without duplicate work.

## F13 — Build results and linked evidence

**Dependencies:** F04, F09, F06, F12.  
**Deliverable:** inspectable recommendations, uncertainties and counterfactual rejections.

**Owned files:** `frontend/src/features/results/*`, `tests/unit/results.test.tsx`, `tests/unit/evidence-links.test.ts`, `tests/e2e/results.spec.ts`, narrow workspace results-slot integration, F13 progress entry.

### Implementation

1. Separate accepted, needs-review and rejected-similar sections. Preserve server ordering and maximum-five shortlist; no padding.
2. Cards show title/company/source/capture time/decision/support/gaps/unknowns. Capture time is not a live availability check.
3. Selecting a supported claim resolves all its candidate/job references from the run snapshot and highlights exact excerpts with provenance. Many-to-many citations are supported.
4. Constraint rejections show actual reasons and source excerpts. Closed/duplicate metadata failures can cite metadata rather than invented prose.
5. Missing/mismatched evidence is unavailable, never replaced with current unrelated text.
6. Render all external/model text inert. Safe http/https links only with new-tab protections. Synthetic source URLs are illustrative, not application CTAs.
7. Keyboard and mobile evidence inspection match desktop capability; no hover/connector-drag requirement.
8. Incomplete token/cost totals are unavailable/incomplete, never `0` via a fallback expression.
9. Feedback applies only to returned jobs, is duplicate-safe, reflects confirmed storage and handles failure. No claim of instant learning.
10. Between-run differences can be shown, but attribute a changed result to a specific constraint only when saved reports support that causal explanation.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/results.test.tsx tests/unit/evidence-links.test.ts
npm --prefix frontend run test:e2e -- tests/e2e/results.spec.ts
uv run pytest tests/test_evidence_web.py tests/test_idempotency_web.py
```

Cases: 0/1/5 accepted, review-only, rejection-only, partial/failure, long excerpts, multiple/missing/cross-job citations, self-report-only match, retrieval-only with no invented explanations, incomplete usage, unsafe URLs/HTML, feedback failure, duplicate titles/different IDs, mobile focus/scroll/close and no probability score.

**Done when:** every displayed supported match/rejection can be inspected against its exact available evidence without hiding uncertainty.

## F14 — Export validated public evaluation data

**Dependencies:** F01.  
**Deliverable:** reproducible evaluation artifact independent of live API availability.

**Owned files:** `scripts/export_web_evaluation.py`, `tests/test_evaluation_export_web.py`, `frontend/src/content/evaluation.generated.json`, `docs/frontend/evaluation-data-contract.md`, F14 progress entry. Existing evaluation sources remain read-only.

### Implementation

1. Inspect actual saved schemas; reuse existing scoring/validation logic where appropriate. Do not invent frontend metric formulas.
2. Export a small versioned public artifact containing hashes/timestamp/models/dataset/splits, completeness/eligibility/live flags, review coverage, attempted/completed/partial counts, per-variant values, denominators and caveats.
3. Keep searches, recorded attempts, final cases, memory phases and held-out phases distinct. Do not replace every denominator with 30.
4. Preserve numeric units and explicit missingness, e.g. `{value:null,status:"unmeasured",numerator:0,denominator:0}`. Zero denominator is not zero error.
5. Known cost subtotal is separate from unknown total/mean; do not divide subtotal by all runs and call it complete mean.
6. Provisional export is allowed for supported real measurements while review/completeness flags remain false. Reject mock/mixed measurements from actual metrics. Keep runs grouped by recorded model, prompts, corpus and evaluation configuration; a config change cannot silently extend the same benchmark aggregate. Missing source file differs from an unmeasured field.
7. Export limited dev scenario examples with expected/observed/review state. No fabricated outputs for unreached cases. Do not expose held-out answers for prompt tuning before evaluation is frozen.
8. Allowlist public fields; remove résumé bodies, prompts, secret/config values, arbitrary diagnostic strings and internal machine paths.
9. `--check` performs a deterministic no-write hash/content comparison and fails for stale exports.
10. No source edits, model calls, prompt tuning, hidden retry aggregation or converting pending review to completed.

### Verification gate

```bash
uv run python scripts/export_web_evaluation.py
uv run python scripts/export_web_evaluation.py --check
uv run pytest tests/test_evaluation_export_web.py tests/test_eval_runner.py
git diff --check
```

Test partial/complete live, mock input, missing file, stale hash, zero denominator, incomplete cost, pending review, malicious text and unknown schema. Source hashes remain unchanged.

**Done when:** the UI receives validated public data with all necessary qualifications and no need to parse prose tables or call Gemini.

## F15 — Build the evaluation page

**Dependencies:** F04, F14.  
**Deliverable:** understandable measurements with visible limitations.

**Owned files:** `frontend/src/features/evaluation/*`, `src/app/evaluation/{page,loading,error}.tsx`, `tests/unit/evaluation.test.tsx`, `tests/e2e/evaluation.spec.ts`, F15 progress entry.

### Implementation

1. Lead with the question of quality benefit versus cost/latency of specialized agents.
2. Put provisional/complete status, coverage and review state before metrics. Read generated artifact, no hardcoded run counts.
3. Explain three variants and common gates/retrieval. Retrieval-only does not necessarily mean no embeddings/provider initialization.
4. Exact comparison table plus concise definitions. Charts supplement, not replace, accessible values.
5. Unmeasured metrics have explanations, not empty success charts/zero bars. Incomplete data must not imply complete comparative evidence.
6. Dev scenario inspector shows constraints, expected outcome and actual available outputs; absent runs remain absent.
7. Include the verified provider/accounting diagnostic failure case, distinguishing application fix from external availability.
8. Expandable details include formulas, denominators, source/model versions and measurement boundaries. Search-stage latency is not page-loading time.
9. Server-render readable content; DB/Gemini outage must not break this static page.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/evaluation.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/evaluation.spec.ts
uv run python scripts/export_web_evaluation.py --check
npm --prefix frontend run build
```

Test actual provisional artifact plus complete/empty/unmeasured fixtures, missing usage, fractional formatting, long definitions, mobile tables, keyboard charts and reduced motion. Assert no model/search requests and verify each displayed actual value against source.

**Done when:** a recruiter can understand findings and limitations without reading raw JSON; claims remain within measured evidence.

## F16 — Build a labelled recorded walkthrough

**Dependencies:** F04, F13.  
**Deliverable:** reliable inspection without pretending to run fresh inference.

**Owned files:** `scripts/export_web_replay.py`, `tests/test_replay_export_web.py`, `frontend/src/features/replay/*`, `src/content/replays/*`, `tests/unit/replay.test.tsx`, `tests/e2e/replay.spec.ts`, F16 progress entry.

### Implementation

1. Prefer actual recorded execution for a fictional sample, with snapshots/events/date/model/source provenance.
2. Check available data completeness. Do not reconstruct unseen agent events and call them recorded. Until a suitable real run exists, an illustrative walkthrough is allowed only with a persistent explicit label.
3. Manifest distinguishes `recorded_real` and `illustrative`; synthetic-job source remains visible in either case.
4. Reuse results/evidence components. Provide play/pause, stage navigation, restart and optional speed; all content inspectable without animation.
5. Compressed playback is labelled, and original durations remain distinct from replay time.
6. Never imply recorded results were personalized to a visitor's current private draft. Entering replay preserves but does not submit that draft.
7. Replay makes no paid/model/DB requests and works during API outage; assets are small, versioned and public-safe.
8. Export validation checks sources/hashes/mode labels. Mock or missing evidence cannot be labelled recorded-real.

### Verification gate

```bash
uv run pytest tests/test_replay_export_web.py
npm --prefix frontend run test:unit -- tests/unit/replay.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/replay.spec.ts
```

Test offline replay, zero backend calls, pause/seek/restart, reduced motion, direct slug, invalid manifest, missing evidence, rapid stages, preserved private draft and persistent provenance labels. Actual-recording acceptance remains blocked until a valid source exists.

**Done when:** the walkthrough is reliable and its illustrative/recorded status cannot be mistaken for fresh execution.

## F17 — Build the overview and engineering story

**Dependencies:** F04, F14, F15, F16; isolated visual development can begin earlier.  
**Deliverable:** a distinctive, accurate product introduction.

**Owned files:** `frontend/src/features/overview/*`, `src/app/page.tsx`, `src/content/product.ts`, `public/media/overview/*`, `tests/unit/overview.test.tsx`, `tests/e2e/overview.spec.ts`, F17 progress entry.

### Implementation

1. Use approved headline/story; keep first viewport concise with an obvious working CTA.
2. Illustrative example reveals title/skills, then a conflicting requirement, then a cited rejection. Explicitly label illustration and do not imply a real employer/measurement.
3. Video only with a real approved source, poster, controls, captions/transcript and lazy load. No sound autoplay or empty placeholder player.
4. Explain four engineering decisions with specific inspectable details and accessible architecture interactions.
5. Show correction as a possible bounded branch, not a mandatory stage. Distinguish deterministic processing from model calls.
6. Evaluation preview derives from generated data and includes provisional status.
7. Brief builder section links verified About/GitHub targets. No invented adoption, testimonials, scale, awards or speed guarantees.
8. Mostly server-render initial text/visuals; defer video/heavy diagrams and keep first-route JS small.
9. Essential copy remains readable if JavaScript/animation is delayed.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/overview.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/overview.spec.ts
npm --prefix frontend run build
```

Test CTA, architecture keyboard/touch controls, content without animation, video present/absent, no broken media, captions, evaluation flags, mobile hierarchy and verified nonplaceholder links. Manually assess whether the product is understood from the first screen.

**Done when:** the homepage communicates the personal problem and technical approach and directs visitors to working experiences.

## F18 — Build About, résumé and selected projects

**Dependencies:** F04.  
**Deliverable:** factual personal portfolio with approved assets.

**Owned files:** `frontend/src/features/about/*`, `src/app/about/page.tsx`, `src/content/about.ts`, `public/media/about/*`, `public/resume/*`, `tests/unit/about.test.tsx`, `tests/e2e/about.spec.ts`, `docs/frontend/content-inventory.md`, F18 progress entry.

### Implementation

1. Read current approved résumé/project sources before writing specifics; do not trust stale remembered dates or generated bullets.
2. Ask for missing factual content only when authorized sources cannot provide it. Continue components with clearly nonpublishable local placeholders; never publish invented filler.
3. Include concise introduction/target role, CareerMatch contribution, selected projects and verified links. Arma-flow/RAG descriptions/results require evidence.
4. Each project states problem, personal contribution, decisions and supported outcome. Separate individual and team contributions.
5. Provide readable HTML résumé summary and approved PDF preview/download. Optional DOCX only when a real approved file exists. Embed cannot be the only accessible résumé.
6. Confirm source asset is approved for public phone/address/email disclosure; do not silently publish private source metadata or documents.
7. Verify filenames/MIME/headers/existence and links. No download button pointing to a missing file.
8. Learning section uses actual decisions/failures. No skill-rating bars or unsupported expertise claims.

### Verification gate

```bash
npm --prefix frontend run test:unit -- tests/unit/about.test.tsx
npm --prefix frontend run test:e2e -- tests/e2e/about.spec.ts
npm --prefix frontend run build
```

Test downloads open, PDF fallback, mobile, heading semantics, external link safety, no placeholder contacts, optional missing fields. Manually compare published content to approved sources and record public asset hashes/status.

**Done when:** content/downloads are accurate and approved. Missing required content remains a release dependency, not fabricated completion.

## F19 — Verify the full browser-to-worker journey

**Dependencies:** F08, F09, F10, F11, F12, F13, F14, F15, F16, F17, F18.  
**Deliverable:** real integration evidence, distinct from browser fixtures.

**Owned files:** `scripts/run_web_integration.py`, `tests/web_integration/*`, `frontend/tests/e2e/integration/*`, `frontend/playwright.integration.config.ts`, frontend package integration script, deletion lifecycle integration assertions (implementation belongs to F08), focused fixes in owning feature modules, F19 progress entry.

### Implementation

1. Start an actual private API, Next gateway, PostgreSQL schema and separate worker. Inject a deterministic provider through test-only dependency construction; do not add a publicly activatable production mock switch.
2. Use a unique disposable schema/database and refuse production URLs. Cleanup only those processes/data. Never erase the user's database volume to obtain a clean test.
3. Exercise both sample and actual multipart upload paths through HTTP/gateway/API. Provider extraction can be doubled; validation, sessions, persistence and queue must be real.
4. Test confirmation, added self-reported skill, preferences, query, progress, all result buckets, exact citations and feedback.
5. Change preferences, rerun, refresh/reopen browser and verify persisted versions. Old run keeps old preferences/evidence.
6. Two independent browser contexts demonstrate isolation. Also test conflicting tabs sharing one session.
7. Verify the deletion lifecycle already implemented in F08 through the real gateway: revocation, search and extraction draining, pending-status receipt, safe removal of private content and cleared caches/cookies. Include deletion during an active extraction and worker restart during cleanup. F19 is not the first implementation of deletion. Minimal retained noncontent accounting must be documented honestly.
8. Provider/API/worker outages preserve user work and offer replay explicitly. No hidden fixture substitution.
9. Audit privacy across requests, URLs, logs, public page serialization, caches, evaluation/replay exports and screenshots/traces intended for sharing.

### Verification gate

```bash
uv run python scripts/run_web_integration.py --suite core
uv run python scripts/run_web_integration.py --suite isolation
uv run python scripts/run_web_integration.py --suite recovery
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Harness reports services/processes, ports, isolated schema, provider-double mode, cleanup and assertion counts. Fail if worker never starts, HTTP is bypassed or required cases are skipped.

**Done when:** actual browser/gateway/API/DB/worker completes the journey with honest explicit provider simulation and no browser-fixture shortcut in integration tests.

## F20 — Polish motion and interaction continuity

**Dependencies:** F19.  
**Deliverable:** polished, interruption-safe transitions over working functionality.

**Owned files:** shared motion tokens/helpers, feature animation/styles, focused additions to existing `frontend/tests/e2e/{primitives,workspace,results}.spec.ts`, `frontend/tests/unit/motion-preferences.test.tsx`, F20 progress entry. No API/matching changes.

### Implementation

1. Apply the section 7 palette/motion vocabulary consistently. CSS handles simple transitions; use Motion only where it simplifies coordinated presence. Do not write a custom animation engine or remove visual polish merely to reduce infrastructure.
2. Preserve shell/task state across routes; show data/errors promptly, independent of entrance completion. Stable panel expansion and evidence highlights must not remount lists on every poll.
3. Test keyboard/touch sheets, natural nested scrolling, safe-area and onscreen-keyboard behaviour. Explicit Close/Escape remain primary; drag-dismiss physics stays deferred.
4. Honour reduced-motion at first render and runtime; no forced replay autoplay. Focus and announcements depend on user action and state, not fragile animation-end timers.
5. Clean up timers/listeners/observers/RAF/object URLs and stop inactive effects. No scroll hijacking, custom cursor or indefinite decorative animation.
6. Inspect transitions on representative hardware, record conditions and fix visible jank. Do not claim universal 60 fps from one device.

### Verification gate

```bash
npm --prefix frontend run test:e2e -- tests/e2e/primitives.spec.ts tests/e2e/workspace.spec.ts tests/e2e/results.spec.ts
npm --prefix frontend run test:unit -- tests/unit/motion-preferences.test.tsx
npm --prefix frontend run typecheck
```

Include a few normal-motion interruption cases alongside reduced-motion tests: rapid navigation, Escape mid-transition, reopening sheets, changing evidence, resize and active search navigation. Manually review desktop/mobile transitions with synthetic data. No separate motion/gesture framework or automated animation screenshot suite is required.

**Done when:** motion supports continuity without delaying actions, losing state or obstructing keyboard/touch use.

## F21 — Audit accessibility, browser behaviour and performance

**Dependencies:** F20.  
**Deliverable:** documented V1 compatibility and production-build measurements.

**Owned files:** `frontend/tests/e2e/accessibility/*`, focused core browser assertions, `docs/frontend/qa-matrix.md`, focused style/accessibility fixes, F21 progress entry. Optional Firefox/WebKit CI configuration only if an available host supports it.

### Required matrix

| Dimension | V1 coverage |
| --- | --- |
| Automated engine | Chromium required; Firefox/WebKit optional CI, report unrun coverage |
| Viewports | 320×800, 390×844, 768×1024, 1440×900 |
| Browser preference | Light and dark, same intended dark-purple site |
| Motion | Normal and reduced in existing flows |
| Accessibility | Axe, keyboard, screen-reader spot check, forced colours, 200%/400% zoom |
| Network | Slow response, offline after start and reconnect |
| Content/input | Empty/long/Unicode/inert markup; mouse/keyboard/touch emulation |
| Browser spot checks | Firefox and real Safari/iOS when available; unavailable checks explicitly recorded |

### Implementation

1. No unresolved serious/critical axe violations. Manually check headings, contrast, names/labels, errors, focus restoration, announcements, skip links and touch targets; axe alone does not prove accessibility.
2. Check explicit first-frame theme, native/autofill controls, charts/media/errors in both browser preferences and forced colours. Ensure 100dvh/fallback layouts allow long content and keyboard scrolling; viewport emulation does not test Safari's engine.
3. Check tiny widths/zoom, sticky elements and safe-area insets; only labelled tables may overflow their region. Report actual browser/device versions and known limitations. Missing WebKit binaries on Zorin are not by themselves a launch blocker; a known serious functional defect is.
4. Audit a production build manually with browser tools/Lighthouse under recorded conditions. Targets: LCP ≤2.5 s, CLS ≤0.1 and prompt interaction feedback (about 200 ms), separate from model latency. Record measurements and explain material misses; do not build a flaky automated Lighthouse gate for V1.
5. Inspect route JS against the framework baseline, aiming roughly ≤250 KiB compressed initial JS for content pages and ≤350 KiB for demo where feasible. Lazy-load video/replay/details, reserve image dimensions and avoid huge public JSON hydration.
6. Check terminal/session-change polling cleanup and render churn. Investigate console errors, failed resources and hydration warnings. Manually inspect representative screenshots; no pixel-diff suite or automatic baseline acceptance required.

### Verification gate

```bash
npm --prefix frontend run test:a11y
npm --prefix frontend run test:e2e -- tests/e2e/theme-shell.spec.ts tests/e2e/workspace.spec.ts tests/e2e/results.spec.ts
npm --prefix frontend run build
```

Record manual production-performance observations, keyboard/screen-reader results and optional-engine checks in the QA matrix. Separate required gate failures from optional coverage gaps; never silently skip a required Chromium/a11y check. Additional browser suites may be added later when useful.

**Done when:** required checks pass, no known serious defect remains, performance is measured honestly and optional browser/device coverage gaps are visible.

## F22 — Package deployment and operating controls

**Dependencies:** F08, F09, F19; public release additionally needs F21.  
**Deliverable:** deployable web/API/worker/DB stack with safe operations.

**Owned files:** `frontend/Dockerfile`, `frontend/.dockerignore`, root `Dockerfile`, `compose.web.yaml`, `deploy/*`, `scripts/web_healthcheck.py`, `.env.example` (names/placeholders only), `docs/frontend/deployment.md`, `tests/test_deployment_web.py`, deployment config settings, F22 progress entry. Keep existing Compose usable until retirement.

### Implementation

1. Separate web, private API, worker and PostgreSQL. Only web/reverse-proxy ingress is public. Local DB/API exposure belongs in explicit development configuration.
2. Use a Node runtime/host compatible with Next and the extraction request bound, including upload time, total request duration and response limits. Export identical nonsecret file/body/deadline settings to gateway and backend and fail readiness on drift. Python worker must be a persistent service, not frozen when an HTTP response ends.
3. Health/readiness checks for all services, including worker process, ownership connection and last successful queue poll; no model calls, ingestion or benchmark. Homepage can stay available when fresh search is disabled.
4. Reconcile matching-model Compose override with the approved application default. Do not accidentally restore a different model. Display recorded model per run, not merely today's setting.
5. Run one Alembic migration job before API/worker readiness. For a verified existing legacy DB use the F05 baseline adoption path, never blind `stamp head`; empty DB uses `upgrade head` directly. Back up and verify schema/data preservation. Disable production `create_all()` races and concurrent migration jobs; incompatible schema fails safely. Worker deployments are stop-before-start with verified child/container teardown and singleton-lock enforcement.
6. Seed synthetic corpus intentionally with hashes/model/vector provenance. Do not recompute embeddings on every startup. Test/offline vectors cannot silently enter fresh real retrieval.
7. Configure HTTPS, secure cookies, trusted proxy, origin/CSRF, no-store, CSP, MIME and referrer protections. Explicit approved media sources; avoid wildcard security relaxations.
8. Configure limits for request/file sizes, parsing resources, active search/extraction concurrency, queue, persistent atomic daily quotas and per-operation call/token/retry bounds, with a fresh-execution kill switch. Missing required configuration yields an honest unavailable capability.
9. Redact logs and schedule retention cleanup. No request bodies/DB URLs in logs; no cleanup of shared corpus/evaluation.
10. Document rollback and compatible additive schemas. Incompatible clients get a safe version error, not malformed state.
11. Provide one documented local startup command after configuration. Bootstrap must not automatically spend unbounded embedding quota.
12. Prepare local/staging release artifacts. Public publishing is an explicitly authorized release action, not a side effect of tests or this document.

### Verification gate

```bash
uv run pytest tests/test_deployment_web.py
docker compose -f compose.web.yaml config --quiet
docker compose -f compose.web.yaml build
uv run python scripts/web_healthcheck.py --local
```

Do not print fully interpolated Compose output containing secrets. Test persistence after restart, worker ownership-connection loss and abrupt parent/container termination, missing key/pricing, denied public DB/API ports, production cookie behaviour, failed migration, incompatible corpus vectors, queue saturation and cleanup scope. Start required local containers before running healthcheck and document lifecycle.

**Done when:** deployment is reproducible with actual private boundaries, bounded work, verified health/recovery and accurate operating instructions. A successful image build alone is insufficient.

## F23 — Run release regression and bounded live smoke

**Dependencies:** F21, F22.  
**Deliverable:** separate evidence for UI, integration and real-provider readiness.

**Owned files:** `scripts/verify_web_release.py`, `tests/test_live_smoke_web.py`, `docs/frontend/release-checklist.md`, `docs/frontend/release-verification.md`, scoped fixes/tests, F23 progress entry.

### Implementation

Complete the deterministic gate and report the real-provider smoke separately. Neither substitutes for the other.

#### Deterministic release gate

1. Clean frontend install/build, complete unit/browser suites and real-API integration harness.
2. Existing backend regressions from audited non-live selection. Legacy live gates not run are recorded, not passed.
3. Generated contracts/evaluation/replay exports checked for freshness/provenance. Original benchmark source data unchanged.
4. Verify production auth/session/cache defaults and inability to activate test providers via public data or client env.
5. Inspect packaged four routes, links/downloads, disabled source, replay labels, mobile and failure paths.

#### Bounded live smoke

1. Run when the live verification step is authorized and key/provider/corpus/budget prerequisites exist. Invoking this requested step can provide that authorization; do not ask again unnecessarily.
2. Use fictional data: one small real profile extraction and one fresh search through gateway/API/worker. Bound calls/time/spend beforehand. Do not run the whole benchmark.
3. Confirm actual progress before completion, citation resolution, snapshots, recorded models and `used_mock_fallback=false`.
4. Provider 503/504 is recorded honestly. It may leave UI integration verified, but it blocks a successful live-execution claim. No fixture substitution.
5. No loop retries. One deliberate diagnostic retry may be justified after diagnosis and budget check; keep a clear record of known/unknown usage.
6. A successful public-safe recording can be exported through F16. Smoke results never overwrite benchmark metrics.
7. Text-PDF extraction does not verify scanned-PDF vision; record that separate coverage limitation.

### Verification gate

```bash
uv run python scripts/verify_web_release.py --mode deterministic
uv run pytest tests/test_live_smoke_web.py
```

The live smoke requires explicit invocation and reports missing prerequisites clearly. Exclude it from default deterministic CI. Release script lists commands/counts/skips; no silent skip-as-pass behaviour.

**Done when:** report states frontend verified, real API/DB/worker integration verified, and live smoke passed/blocked independently. Full fresh-execution release requires an observed real success. Evaluation remains provisional until its separate original gates are satisfied.

## F24 — Retire Gradio and finish the handoff

**Dependencies:** F23.  
**Deliverable:** one maintained web frontend and accurate developer documentation.

**Owned files:** `app/ui/gradio_app.py`, `app/ui/__init__.py` (remove/archive after parity), `pyproject.toml`, `uv.lock`, `scripts/bootstrap_demo.py`, `tests/test_end_to_end_demo.py` (obsolete UI references only), packaging files (obsolete UI references), `README.md`, locally maintained blueprint migration pointer, `docs/demo_script.md`, `docs/frontend/handoff.md`, F24 progress entry.

### Implementation

1. Compare current Gradio behaviour to the replacement. Document parity/deliberate replacements. Reconcile current uncommitted user edits before archival; do not discard them.
2. Remove Gradio dependency/imports/port 7860 only after replacement verification. Use uv; no unrelated dependency upgrades.
3. Update bootstrap/imports so it works without removed UI. Preserve historical Git history; do not remove source history just to eliminate text matches.
4. README reflects actual setup and verified capabilities, not blanket Complete labels. Evaluation stays provisional if unfinished.
5. Demo script covers sample, provenance, search, rejection, preference change and evaluation caveats. Do not promise a fixed provider duration.
6. Handoff includes contracts, architecture, commands, fixture/live distinction, theme/motion tokens, ownership, deployment, env names, rollback and limitations.
7. Unavailable live listings remain future work; no scraping changes to deterministic ingestion during UI retirement.
8. Re-run deterministic release after cleanup and do a fresh setup in a disposable checkout/environment; never reset the user's DB to test setup.

### Verification gate

```bash
uv sync --frozen
uv run python scripts/verify_web_release.py --mode deterministic
npm --prefix frontend ci
npm --prefix frontend run build
git diff --check
```

Search active source/setup for Gradio imports, port 7860 and old Bengaluru controls. Explain intentional historical references. Verify bootstrap/docs/container commands work with Gradio uninstalled.

**Done when:** another developer can clone, configure, start, test and operate the new site without a hidden dependency on the retired UI.

---

## 12. Final acceptance matrix

This complements step tests; it does not replace them.

| ID | Scenario | Pass condition | Primary steps |
| --- | --- | --- | --- |
| A01 | Light browser preference | Readable dark-purple theme from first frame | F03, F21 |
| A02 | Dark browser preference | Same intended theme, no double inversion | F03, F21 |
| A03 | Reduced motion | All work usable without movement/autoplay | F04, F20 |
| A04 | Keyboard only | Visible focus and complete navigation/forms/inspection | F04, F21 |
| A05 | Mobile | No page overflow; technical detail per step accessible | F12, F21 |
| A06 | PDF upload | Owned draft/evidence; no silently inferred constraints | F06, F10 |
| A07 | Invalid upload | No paid call for invalid input, useful recovery | F06, F10 |
| A08 | Fictional sample | Unique clone per session, no extraction charge | F06, F10 |
| A09 | Evidence review | Exclusion/addition accurate, self-report not proof | F10, F11 |
| A10 | Preferences | Actual supported semantics and no special-city button | F11 |
| A11 | Double submit | Single task/execution for same intended mutation | F07, F12 |
| A12 | Progress | Event visible before terminal result, actual stage | F08, F12 |
| A13 | Correction | Actual bounded correction displayed once | F08, F12 |
| A14 | Mid-search reload | Existing task restored, no duplicated model call | F12, F19 |
| A15 | Network loss | Last known state, bounded reconnect, no repost | F09, F12 |
| A16 | Cancel | Process stopped before cancelled claim | F08, F12 |
| A17 | Match evidence | Exact candidate/job citations inspectable | F06, F13 |
| A18 | Unknown | Review state, not accepted/failed | F13 |
| A19 | Rejected similar job | Real reason and excerpt/metadata source | F13 |
| A20 | Empty result | Success distinguished from error | F12, F13 |
| A21 | Missing source | Explicit unavailable, no guessed text | F06, F13 |
| A22 | Preference update | Future run uses new version; old run stays pinned | F07, F11, F19 |
| A23 | Conflicting tabs | 409 resolved with local edits preserved | F11, F19 |
| A24 | Different visitors | Cannot access each other's resources | F05, F19 |
| A25 | Legacy route bypass | Denied by production private boundary | F05, F22 |
| A26 | Provider failure | Honest error and deliberate replay alternative | F08, F12 |
| A27 | Budget exhausted | Refused before new paid work | F08, F22 |
| A28 | Unknown usage | Incomplete values never shown as zero | F13, F15 |
| A29 | Evaluation | Source values, denominators/review status preserved | F14, F15 |
| A30 | Replay | Labelled recorded/illustrative, no inference | F16 |
| A31 | Live source selector | Unavailable, zero requests | F12 |
| A32 | Media/downloads | Approved files open; no dead CTA | F17, F18 |
| A33 | Data deletion | Revoked access, search/extraction drained, pending status, safe removal | F05, F07, F08, F19 |
| A34 | Restart | Preferences persist, tasks reconcile without duplicate billing | F08, F22 |
| A35 | Production build | No fixture activation, secrets or private caching | F09, F22, F23 |
| A36 | UI retirement | New setup works without Gradio/7860 | F24 |
| A37 | Existing database adoption | Verified baseline stamp then web upgrade; existing rows/indexes preserved | F05, F22 |
| A38 | Empty database | Complete baseline + web migrations without stamping | F05, F22 |
| A39 | Extraction deadline | Subprocess bounded; no late writes or duplicate paid retry | F08, F09 |
| A40 | Upload boundary | File/multipart limits agree; streamed oversize rejected before inference | F06, F09 |
| A41 | Singleton recovery | No overlapping worker publication or automatic replay after crash | F08, F22 |
| A42 | Benchmark configuration | Model/config changes never silently mixed into old measurements | F00, F14, F22 |

## 13. AI handoff prompt

```text
Implement Step Fxx from docs/FRONTEND_IMPLEMENTATION_PLAN.md.
Read sections 1–11, the requested step and its prerequisites first.
Inspect current checkout, applicable instructions and dirty files.
Read docs/frontend/PROGRESS.md and verify latest prerequisite entries; planned interfaces may not exist yet.
Implement only owned files and documented integration points.
Preserve matching behaviour, evidence provenance, approved models and evaluation honesty.
Use real contracts; label fixtures and provider doubles explicitly.
Apply the AGENTS.md lean-testing override: 1–2 browser smoke flows, compact parameterized lower-layer tests and scoped fail-fast output.
Debug only failing tests; run older relevant regressions once at the end.
Blocked/user-run checks are not successful checks until output is provided.
Append a 4–5 line entry to docs/frontend/PROGRESS.md with status, decisions/deviations, verification pass/fail + test mode, and blockers. Do not create per-step report files.
Do not commit unless asked.
Stop after the requested step and give a concise evidence-based report.
```

### Resolving conflicts and missing requirements

- Current explicit user instruction takes priority over historical examples.
- Unsupported global filtering needs a separately specified backend extension, not a cosmetic universal control.
- Missing assets/metrics get accurate unavailable states and tracked dependencies.
- If hosting cannot support a worker/request lifetime, revise deployment before relying on a fragile workaround.
- If UI needs new data, add a scoped DTO/authorized endpoint and tests. No DB dump or ownership bypass.
- Update specific obsolete tests while preserving their underlying integrity assertion.
- Never swallow errors into empty arrays, disable typechecking, weaken assertions or silently use mock fallback for green tests.

## 14. Deferred scope

- Live ATS/job-board ingestion and refresh/availability checks.
- General worldwide residence/visa/work-authorization reasoning beyond current supported rules.
- Applications, employer messaging, résumé rewriting and social login.
- Learned personalization from feedback.
- Claims of agent superiority before completed reviewed evaluation.
- Arbitrary editing of extracted evidence without an audited update contract.
- SSE/WebSockets, distributed queue infrastructure and horizontal scaling without a demonstrated need.
- Custom migration engine, renewable worker leases, distributed fencing and estimated-dollar reservation ledger unless topology/scale later requires them. Single-worker ownership and conditional writes remain required.
- Custom drag-dismiss physics, separate animation E2E infrastructure, mandatory three-engine/pixel-diff/performance CI. Keep meaningful core motion/a11y checks and recorded manual audits now.
- Separate light-site palette. Browser light-preference compatibility remains required now.

## 15. Official reference documentation

Check current official documentation during version selection/implementation. Framework sources inform mechanics; project-specific contracts come from this plan and source code.

- [Alembic commands: stamp records a revision without running migrations](https://alembic.sqlalchemy.org/en/latest/api/commands.html#alembic.command.stamp)
- [Alembic cookbook: schema creation and revision stamping](https://alembic.sqlalchemy.org/en/latest/cookbook.html#building-an-up-to-date-database-from-scratch)
- [Python multiprocessing: spawn and process lifecycle](https://docs.python.org/3.12/library/multiprocessing.html)
- [AnyIO threads: cancellation limitations](https://anyio.readthedocs.io/en/stable/threads.html)
- [Next.js Proxy body buffering](https://nextjs.org/docs/app/api-reference/config/next-config-js/proxyClientMaxBodySize)
- [Vercel larger request-body beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)
- [Next.js release tags](https://github.com/vercel/next.js/releases)
- [Next.js scheduled December security notice](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026)
- [Next.js App Router](https://nextjs.org/docs/app)
- [Next.js deployment](https://nextjs.org/docs/app/getting-started/deploying)
- [Next.js self-hosting](https://nextjs.org/docs/app/guides/self-hosting)
- [MDN: color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/color-scheme)
- [MDN: prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme)
- [MDN: forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/forced-colors)

## 16. Validation of this planning document

Check that all F00–F24 sections exist exactly once; each has dependencies, owned files, implementation, verification and a done condition; dependencies reference existing steps without cycles; commands match the files/scripts the plan creates; active requirements contain no custom migration engine, renewable leases or dollar-reservation ledger; existing/empty/drifted database paths and F08 deletion ownership agree throughout; code fences are balanced; no credentials/private résumé content are included; planned work is not presented as completed implementation.

The checks for this document validate the plan's structure and internal consistency only. They do not run the application's future frontend/backend tests or prove the application bug-free.
