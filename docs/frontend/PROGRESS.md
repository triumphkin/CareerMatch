# Frontend progress

Migrated on 11 December 2026 from existing F00–F04 reports; verification below is reported historical evidence, not tests rerun during this documentation update. Latest entry per step is authoritative. F05 onward has no completion recorded.

## F00 — Baseline audit (`DONE`)
- **Decisions/Changes:** Recorded backend contracts, model drift and provisional evaluation; no application changes.
- **Verification:** Contracts 52 pass; deterministic regressions 248 pass; ruff pass (unit fixtures/doubles).
- **Blockers / Notes:** DB/socket/Docker checks blocked in that environment; F01 records later user-reported local DB/API success. Matching model drift remains for F22.

## F01 — Web contracts and fixtures (`DONE`)
- **Decisions/Changes:** Added strict DTOs, deterministic exports and fictional fixtures; defined extraction reconciliation and restricted deletion receipts.
- **Verification:** 258 contract tests pass; export/check, ruff and whitespace pass (unit fixtures; no runtime endpoint verification).
- **Blockers / Notes:** APIs, migrations and workers remain future work; generated contract is not runtime OpenAPI proof.

## F02 — Frontend runtime and test foundation (`DONE`)
- **Decisions/Changes:** Pinned Next/React/TypeScript; four route placeholders, generated types and guarded fixture harness.
- **Verification:** Install, lint, typecheck, build, unit and Chromium browser/a11y gates pass (unit/browser fixtures).
- **Blockers / Notes:** Temporary Node/browser paths; ESLint support/peer limitation retained. No backend/live-provider verification.

## F03 — Dark-purple responsive shell (`DONE`)
- **Decisions/Changes:** Added theme, local fonts, responsive navigation and stable provider composition; preserved existing work.
- **Verification:** Unit/browser gates, lint, typecheck and build pass (Chromium desktop/mobile/reduced motion; fixture/emulated checks).
- **Blockers / Notes:** Firefox/WebKit and physical devices untested; routes remain placeholders and session/workflow providers await implementation.

## F04 — Accessible primitives and motion (`DONE`)
- **Decisions/Changes:** Added reusable controls, native dialog/sheet/popover, tags and motion cleanup; fixed native-close scroll-lock defect.
- **Verification:** 16 unit + 27 browser checks pass; lint/typecheck/build and prior regressions pass (unit doubles/Chromium fixtures).
- **Blockers / Notes:** No required gate blocked; other engines and live backend flows unverified. F05 is the next sequential candidate, not implemented here.

## F05 — Sessions, ownership and Alembic migrations (`BLOCKED`)
- **Decisions/Changes:** F01 prerequisite verified from log; inspected F05 scope and core integration points. Local plan is v1.4 with approved overrides; no implementation changes made.
- **Verification:** Dependency setup `uv add alembic` failed (exit 2: uv cache is read-only in sandbox); no tests, PostgreSQL DDL or live-provider calls run.
- **Blockers / Notes:** Awaiting user-run dependency setup output before implementation; existing dirty work preserved, no commit. Browser integration remains deferred to F19.

## F05 — Sessions, ownership and Alembic migrations (`BLOCKED`)
- **Decisions/Changes:** Added hashed sessions/ownership, expiry/revocation/deletion receipts, fail-closed lifecycle composition, production route protection/readiness, two frozen revisions and read-only schema manifest/checker; preserved local legacy mode and existing work. No commit.
- **Verification:** Four unique focused unit cases and route inventory pass; scoped ruff and diff checks exit 0. Full gate exits 1 (3 pass, PostgreSQL setup blocked); legacy API regression exits 1 (1 pass, TestClient sockets blocked). No live Gemini or real DDL verified.
- **Blockers / Notes:** Docker exit 1; checker exit 2 (sandbox connectivity). Confirmed old `test_exact_eight_models_and_columns` fails with web metadata; `tests/test_db_init.py` is outside F05 ownership and needs an authorized inventory amendment. F07/F08 own active-work drain/scheduling; F19 owns browser integration.
- **Follow-up:** User must run the documented real PostgreSQL gate; schema equivalence is source-audited only. Exact commands/exit codes are in the completion reply; migration adoption must follow `database-migrations.md`, never blind stamp head.

## F06 — Profile restoration, capabilities and evidence (`BLOCKED`)
- **Decisions/Changes:** Inspected F06 and F05 migration integration; no F06 implementation files changed.
- **Verification:** No tests run; F05 prerequisite remains blocked and F06 focused test files do not yet exist.
- **Blockers / Notes:** F05 `alembic/env.py` rejects revisions after `web_sessions_v1`, and `scripts/check_db_baseline.py` readiness requires the F05-only manifest; F06 snapshots require extending both earlier-step files. Browser integration remains deferred to F19.
- **Follow-up:** Request a narrow ownership amendment for migration environment/readiness and resolve F05 PostgreSQL verification before completing F06.

## F06 — Profile restoration, capabilities and evidence (`BLOCKED`)
- **Decisions/Changes:** Added owned profile/sample/review routes, bounded previews/uploads, capability discovery, and run-pinned evidence/result/trace reads. Shared extraction of legacy persistence/confirmation/preference logic and extended migration readiness and gate inventories for `web_evidence_v1`.
- **Verification:** `uv run --no-sync pytest -q --tb=short -x tests/test_capabilities_web.py` passed (4, unit doubles). Real PostgreSQL/HTTP, legacy regressions and lint are pending the user-run gate.
- **Blockers / Notes:** Personal extraction and mutation idempotency remain gated for F07/F08. Timestamped trace and snapshot inputs are explicit fixtures until F08 writes real data. Full browser checks remain deferred to F19.
- **Assumption:** F01's fictional student is the source for the built-in sample. Legacy trace rows lack task IDs and timestamps, so web trace displays captured events only.

## F06 — Profile restoration, capabilities and evidence (`DONE`)
- **Decisions/Changes:** Added owned profile and fictional sample flows, capabilities, bounded previews, immutable run snapshots and migration readiness. Shared core confirmation, preference and profile persistence logic with the legacy API.
- **Verification:** User-run gate exit 0: 65 PostgreSQL/HTTP and regression tests, 50 profile/memory tests (1 deselected), and Ruff passed. Focused capability/preview unit tests: 4 passed.
- **Blockers / Notes:** Personal extraction, mutation idempotency, actual graph snapshot capture and active-work draining await F07/F08. Trace and evidence capture currently use explicit fixtures; browser integration awaits F19.

## F06 — Profile restoration, capabilities and evidence (`BLOCKED`)
- **Decisions/Changes:** Corrects the preceding DONE entry: sample creation and confirmation are enabled before the planned mutation idempotency mechanism exists.
- **Verification:** User-reported PostgreSQL/HTTP and regression gate: 65 passed; profile/memory: 50 passed, 1 deselected; Ruff passed. Capability unit tests: 4 passed.
- **Blockers / Notes:** F01 route contracts require idempotency keys for sample creation and confirmation, but F07 owns the durable mechanism. Retries can create duplicate samples or return an already-confirmed error after a lost response. F08 owns real snapshot capture; F19 owns browser coverage.

## F06 — Profile restoration, capabilities and evidence (`DONE`)
- **Scope correction:** F06 meets its stated completion criterion. The plan assigns mutation idempotency on upload, sample clone, confirmation and preference updates to F07 item 7, which depends on F06.
- **Verification:** User-run gate passed: 65 PostgreSQL/HTTP and regression tests, 50 profile/memory tests (1 deselected), and Ruff. Focused capability/preview unit checks: 4 passed.
- **Follow-up:** F07 must make mutation retries safe. F08 owns personal extraction readiness and automatic evidence capture from real runs. Browser integration remains assigned to F19.

## F07 — Durable tasks and mutation idempotency (`BLOCKED`)
- **Decisions/Changes:** Added PostgreSQL task/event/mutation storage, pinned submission, atomic claims, equal-key retry handling, authorized feedback, cancellation and session cleanup. Queue admission is opt-in for local use via `WEB_LOCAL_QUEUE_ENABLED`, with global capacity set by `WEB_TASK_CAPACITY`.
- **Verification:** Focused mutation-key/digest test passed (5 unit cases); diff whitespace check passed. PostgreSQL concurrency, migration, HTTP regressions and Ruff await the user-run gate.
- **Blockers / Notes:** F08 owns model execution, active worker shutdown, extraction and real graph events. Scope includes additive migration readiness, shared legacy feedback validation and existing test fixture integration. Browser integration remains assigned to F19.

## F07 — Durable tasks and mutation idempotency (`BLOCKED`)
- **Decisions/Changes:** Moved three Ruff suppressions onto the shared pytest fixture imports so the fixtures remain available to test collection.
- **Verification:** User-run PostgreSQL/HTTP regression gate passed (74 tests). Ruff reported six F401/RUF100 findings in the three imports. Focused unit gate previously passed (5 cases).
- **Blockers / Notes:** Awaiting Ruff rerun after the comment-only fix. F08 owns model execution, active worker shutdown, extraction and real graph events.

## F07 — Durable tasks and mutation idempotency (`DONE`)
- **Decisions/Changes:** Added durable PostgreSQL tasks, events and mutation receipts; pinned search inputs and wired retry handling, feedback, cancellation and session cleanup.
- **Verification:** User-run PostgreSQL/HTTP regression gate passed (74 tests); Ruff rerun passed after fixture import comment fixes. Focused unit test passed (5 cases).
- **Blockers / Notes:** F08 owns paid execution, active worker shutdown, extraction and real graph events. Browser integration remains assigned to F19.

## F08 — Bounded execution, committed progress, quotas and deletion (`BLOCKED`)
- **Decisions/Changes:** Added Linux spawn isolation, a single PostgreSQL worker lock, guarded publication, live progress and pinned evidence, daily quotas, durable extraction receipts and draining deletion. Added revision `web_execution_v1` and narrow legacy provider/PDF integration hooks.
- **Verification:** Focused network-denied spawn deadline test passed (2 cases, exit 0); diff whitespace check passed. Broader PostgreSQL, worker/recovery, legacy regression and Ruff gates await the user-run command.
- **Blockers / Notes:** Fresh execution requires explicit enablement and verified worker ownership in Linux. Live provider quality and production supervisor behavior remain unverified. Worst-case count/token limits and kill switch are documented in `web_worker.py`.
- **Scope:** F08 is the only step changed. F09 gateway/cookie integration and browser checks remain later work.

## F08 — Bounded execution, committed progress, quotas and deletion (`BLOCKED`)
- **Decisions/Changes:** Fixed a race in the progress test between HTTP authentication's session lock and the worker's one-shot skip-locked claim. A separate read-only connection now observes the committed event before HTTP polling.
- **Verification:** User gate stopped after 3 passes and 1 progress-test failure. The focused rerun stopped at fixture setup locally because PostgreSQL refused the connection.
- **Blockers / Notes:** Awaiting the focused PostgreSQL rerun and remaining gate output. No provider calls were made.

## F08 — Bounded execution, committed progress, quotas and deletion (`BLOCKED`)
- **Decisions/Changes:** Retained the read-only PostgreSQL observer in the progress test so HTTP polling cannot race the worker's one-shot claim.
- **Verification:** User confirmed the focused PostgreSQL progress test passed after the fix. The first three worker tests passed in the earlier fail-fast run, and both isolated spawn deadline cases passed locally.
- **Blockers / Notes:** Remaining F08 tests, legacy regressions and Ruff still need gate output. No live provider calls were made.

## F08 — Bounded execution, committed progress, quotas and deletion (`BLOCKED`)
- **Decisions/Changes:** Pass the hydration hook only when configured. The legacy two-argument call remains compatible with existing tests and callers.
- **Verification:** User gate stopped after 4 passes and 1 orchestration failure. Focused rerun passed all three variants in the failing test (1 passed, exit 0).
- **Blockers / Notes:** Limits and deletion checks passed in the user run. Remaining orchestration/API regressions, non-live verification tests and Ruff need gate output.

## F08 — Bounded execution, committed progress, quotas and deletion (`DONE`)
- Added a supervised search worker, committed progress, bounded extraction, atomic quotas, and session deletion that waits for active work to stop.
- Verified PostgreSQL regressions and subprocess tests with outbound provider traffic disabled. The non-live verification suite passed 66 tests with 2 deselected.
- The final quota, deletion, and extraction tests passed, and Ruff passed.
- F08 has no remaining verification blockers. Live provider quality is tracked in F23.

## F09 — Gateway and typed client (`PENDING VERIFICATION`)
- Added the allowlisted gateway, private cookies, bounded uploads, runtime DTO validation, and a session-aware browser client.
- Adapted current FastAPI credential headers and pending deletion responses to the frozen browser contract.
- Focused gateway unit suite passed all 18 cases with mocked upstream fetch. Broader unit, browser smoke, typecheck, build, and lint await local output.
- Gateway and client extraction deadlines are 50 s and 60 s. Host limits and the full frontend-to-backend flow remain unverified.

## F09 — Gateway and typed client (`DONE`)
- Added allowlisted routes, scoped HttpOnly cookies, bounded uploads, runtime DTO validation, and session-aware retries.
- Gateway unit tests passed locally (18 cases). User confirmed both unit suites, typecheck, and lint passed.
- User confirmed the Chromium desktop smoke test and production build passed after installing Chromium.
- Local checks passed. Deployment limits and full browser-to-FastAPI verification remain separate.

## F10 — Profile input and evidence review (`PENDING VERIFICATION`)
- Added callback-based sample, text, and PDF input and evidence review components with typed API adapters.
- Added stable submission keys, file validation, evidence exclusions, and self-reported statements.
- Focused profile unit test passed (2 cases). Browser smoke and backend integration verification remain outstanding.
- Workflow integration belongs to F12. F10 remains incomplete pending broader verification and remaining edge-case coverage.

## F11 — General preference editor (`PENDING VERIFICATION`)
- Added separate requirement and preference controls, versioned saves, conflict refresh, and pinned-run version display.
- Focused preference tests passed (4 cases). Typecheck, lint, and backend regressions await user verification.
- City selection uses canonical capability values. Alias input and browser smoke coverage remain incomplete.
- Initial values are supplied by the calling workflow and require explicit review before confirmation.

## F11 — Editable preference list types (`PENDING VERIFICATION`)
- Replaced transport tuple types in the editable draft with mode and city arrays, allowing empty intermediate selections.
- Added runtime contract validation before confirmation and preference PATCH requests. Removed the fixture's unsafe hard-constraint cast.
- Focused preference tests passed (4 cases, exit 0). Typecheck, lint, and backend regressions await user rerun.
- F11 remains pending, including the previously reported alias handling and browser smoke coverage.

## F12 — Guided workspace (`IN PROGRESS`)
- Started workspace state and committed-event ordering with session reset and stale-task event protection.
- Focused state test passed (2 cases, exit 0).
- Guided UI, task restoration and polling, cancellation, deletion, and browser verification remain outstanding.
- F10 and F11 previously reported missing verification and functionality. Their outstanding items were not resolved in this step.

## F10 — Profile review completion (`PENDING VERIFICATION`)
- Added retained draft inputs, operation keys across navigation, read-only confirmed evidence, and capability-based PDF checks.
- Focused tests passed (7 cases), including invalid/multiple files, retained retries, duplicate clicks, and late responses.
- Added a Playwright sample/evidence smoke test with explicit browser transport fixtures.
- Browser smoke, typecheck, lint, build, and backend regressions await user output.

## F11 — Preference editor completion (`PENDING VERIFICATION`)
- Added supported city alias handling, retained unsupported entries, navigation draft persistence, and save locking.
- Focused tests passed (15 cases), including conflicts, explicit reapplication, experience bounds, and duplicate roles/skills.
- Added a Playwright requirement/city-alias smoke test with explicit browser transport fixtures.
- Browser smoke and regression checks await user output.

## F12 — Guided workspace composition (`PENDING VERIFICATION`)
- Connected profile/review/preferences/query/results, session restoration, deletion receipts, and committed progress to the demo page.
- Polling uses 1 s active minimum, 10 s hidden-tab interval, and error backoff capped at 30 s with Retry-After support.
- Focused state tests passed (3 cases) and task restoration/poll termination passed (1 case). Added reload smoke coverage.
- Full browser smoke, typecheck, lint, build, and PostgreSQL regressions await user output.

## F10–F12 — Playwright fixture import fix (`PENDING VERIFICATION`)
- User confirmed all 26 unit tests, typecheck, and lint passed.
- Playwright stopped during discovery because Node ESM required JSON import attributes.
- Added explicit JSON import attributes to the shared browser fixture imports.
- Browser smoke, production build, and backend regressions await user rerun.

## F11 — Scoped browser validation assertion (`PENDING VERIFICATION`)
- Browser output confirmed the office-city validation message appeared as expected.
- Scoped its assertion to the preference form to exclude Next.js's route announcer.
- The prior run stopped at this locator ambiguity, leaving the other two smoke tests unrun.
- Browser smoke, production build, and backend regressions await the combined rerun.

## F10–F12 — Verification update (`PASSED`)
- User reported all three Chromium desktop smoke tests, the production build, and PostgreSQL regressions passed.
- Earlier verification passed 26 focused unit tests, TypeScript typecheck, and lint.
- Browser smoke tests use mocked API responses. Live provider and full deployment integration were not exercised.
- F10–F12 implementation and the reported verification checks are complete.

## F13 — Results and linked evidence (`BLOCKED`)
- **Decisions/Changes:** Used the checkout’s v1.4 F13 scope. Added ordered result groups, a run-pinned evidence sheet, saved rejection checks, explicit usage gaps and receipt-confirmed feedback with same-key retries.
- **Verification:** Focused results unit suite passed 11 cases (exit 0) after fixing the jsdom dialog double and retrieval fixture IDs. Used synthetic data and a mocked API, with no live Gemini calls.
- **Blockers / Notes:** Awaiting user-run evidence links, workspace regressions, typecheck, lint, production build, Chromium smoke and PostgreSQL checks. Full browser-to-worker integration stays with F19.

## F13 — Results and linked evidence (`BLOCKED`)
- **Decisions/Changes:** Corrected the verification command to select the pinned Node 24.24.0 and npm 11.21.3. The default Node 18.19.1 lacks the `node:util.styleText` export required by Vitest’s startup dependencies.
- **Verification:** Evidence-link unit suite passed 26 cases (exit 0) on the pinned runtime using synthetic fixtures. The earlier results suite passed 11 cases. The user’s combined run stopped before test execution.
- **Blockers / Notes:** Workspace regressions, typecheck, lint, production build, Chromium smoke and PostgreSQL verification await the user’s rerun. F19 owns full browser-to-worker integration.

## F13 — Results and linked evidence (`DONE`)
- **Decisions/Changes:** Retained the result inspector, pinned evidence and receipt-confirmed feedback.
- **Verification:** User reported the combined unit, typecheck, lint, Chromium, build and PostgreSQL gate passed. Focused synthetic unit suites previously passed 11 and 26 cases.
- **Blockers / Notes:** Browser fixtures do not exercise a live provider. Full browser-to-worker integration remains assigned to F19.

## F14 — Export validated public evaluation data (`IN PROGRESS`)
- **Decisions/Changes:** Inspected the saved evaluation summary and report. The current source records 21 attempts, incomplete usage and pending review.
- **Verification:** No F14 export or tests have been created. A diagnostic `uv run` exited 2 because the default uv cache is read-only in this environment.
- **Blockers / Notes:** Export, schema validation, privacy filtering and all verification remain outstanding. F19 integration is deferred.

## F14 — Export validated public evaluation data (`BLOCKED`)
- **Decisions/Changes:** Added a deterministic allowlisted export validated against EvaluationSnapshot, with provisional coverage, incomplete usage and the absent configuration hash disclosed.
- **Verification:** Export and no-write check passed (exit 0). Seven focused synthetic/source-copy unit cases passed (exit 0); git diff --check passed (exit 0). No provider calls.
- **Blockers / Notes:** User-run evaluation runner regression and Ruff await results. Complete-live and stale-artifact automated cases remain uncovered; F19 integration is deferred.

## F14 — Export validated public evaluation data (`BLOCKED`)
- **Decisions/Changes:** Corrected the eight reported Ruff findings and added focused coverage for the complete live-report format and stale source hashes.
- **Verification:** User-run regression passed 59 tests before the lint fix. Focused suite passed 9 tests (exit 0), artifact check passed (exit 0), and git diff --check passed (exit 0). Tests used saved data and temporary fixtures without provider calls.
- **Blockers / Notes:** Awaiting the user-run Ruff confirmation. The generated evaluation artifact still matches byte for byte.

## F14 — Export validated public evaluation data (`BLOCKED`)
- **Decisions/Changes:** User confirmed Ruff passed. F15 prerequisite inspection found that the generated examples contain status and check counts but omit scenario constraints and actual listing outcomes.
- **Verification:** User reported 59 regression tests and Ruff passed; focused export suite passed 9 cases and artifact check passed in the prior turn.
- **Blockers / Notes:** F15 requires a scenario inspector with constraints and observed outcomes, and a provider/accounting failure case. The public artifact omits those fields and a structured failure diagnostic. F14 ownership prevents correcting them within F15.

## F15 — Build the evaluation page (`BLOCKED`)
- **Decisions/Changes:** Inspected the F14 artifact and evaluation page; no F15 implementation files changed.
- **Verification:** No F15 checks run. F04 is complete, but the F14 artifact lacks data required for F15 acceptance.
- **Blockers / Notes:** Complete F14's public export and its tests before implementing F15. F19 owns full integration coverage.

## F14 — Export validated public evaluation data (`BLOCKED`)
- **Decisions/Changes:** Added development constraints, variant-specific expected and observed job IDs, explicit absent outcomes, separate review flags and safe provider/accounting failure diagnostics. Updated the public contract and regenerated the artifact.
- **Verification:** Focused suite passed 11 tests (exit 0), export and no-write artifact check passed (exit 0), and git diff --check passed (exit 0). Source-copy tests verify source bytes and held-out exclusion; no provider calls.
- **Blockers / Notes:** Awaiting the combined user-run regression and Ruff gate for these additions. F15 implementation remains pending; the missing public fields are now available.

## F14 — Export validated public evaluation data (`DONE`)
- **Decisions/Changes:** Added the public development constraints/outcomes and safe provider failure diagnostics required by the evaluation page.
- **Verification:** User confirmed the updated combined regression and Ruff gate passed. Focused export suite passed 11 tests; export, artifact check and whitespace check passed (exit 0).
- **Blockers / Notes:** F14 export is complete. Source evaluation measurements remain provisional with pending review and incomplete usage accounting.

## F15 — Build the evaluation page (`BLOCKED`)
- **Decisions/Changes:** Used the checkout's v1.4 F15 scope. Added server-rendered coverage, comparison table, definitions, development scenario inspection, safe failure case and source/model details; reused accessible disclosures/table region and omitted optional charts.
- **Verification:** Focused synthetic/source-artifact unit suite passed 11 tests (exit 0); artifact check and whitespace check passed (exit 0). Initial unit run failed on an exact-text assertion, fixed and rerun. No model calls.
- **Blockers / Notes:** Typecheck, lint, build and Chromium desktop/mobile/reduced-motion smoke/a11y checks await user output. Full integration remains assigned to F19.

## F15 — Build the evaluation page (`DONE`)
- **Decisions/Changes:** Completed the server-rendered evaluation page and artifact-based scenario inspection.
- **Verification:** User confirmed typecheck, lint, production build, artifact check and Chromium desktop/mobile/reduced-motion smoke/a11y checks passed. Focused unit suite passed 11 tests.
- **Blockers / Notes:** Evaluation results remain provisional. Full integration stays assigned to F19.

## F16 — Labelled illustrative walkthrough (`BLOCKED`)
- **Decisions/Changes:** Exported the fictional F01 example with source/payload hashes and persistent illustrative/synthetic labels; retained only its supplied events. Added playback and offline evidence reuse. User approved narrow demo-route and Results snapshot/read-only integration.
- **Verification:** Replay exporter tests passed 6 cases (exit 0); frontend tests passed 9 cases (exit 0); artifact check and whitespace check passed (exit 0). Used explicit illustrative data without provider calls.
- **Blockers / Notes:** User-run lint, typecheck, existing results regressions and two Chromium smoke flows await output. Actual-recording acceptance remains BLOCKED pending a suitable real source. F19 owns full integration coverage.

## F16 — Labelled illustrative walkthrough (`BLOCKED`)
- **Decisions/Changes:** Replaced tuple-union concat with array spread and removed unsupported Testing Library role-query options. String accessible-name queries retain exact matching by default.
- **Verification:** User-run results regressions passed 37 cases, then typecheck failed with seven errors in two F16 files. After correction, focused replay tests passed 9 cases (exit 0).
- **Blockers / Notes:** Awaiting typecheck, lint and Chromium/build rerun. Actual-recording acceptance remains blocked pending a suitable real source; F19 owns full integration coverage.

## F16 — Labelled illustrative walkthrough (`BLOCKED`)
- **Decisions/Changes:** Changed the résumé textarea smoke-test locator to its textbox role and accessible name. The saved failure snapshot confirms that input mode and both private draft values survived navigation.
- **Verification:** User-run desktop offline replay passed, then draft-preservation smoke timed out on an exact label locator. No application change was needed; whitespace check passed (exit 0).
- **Blockers / Notes:** Awaiting focused desktop rerun, then remaining viewport/motion smoke checks. Actual-recording acceptance stays blocked pending a suitable real source.

## F17 — Overview and engineering story (`BLOCKED`)
- **Decisions/Changes:** Used F04/F14 under the user prerequisite override. Added approved hero copy, native interactive illustrative rejection, four engineering decisions, architecture disclosures, artifact-based evaluation preview and builder links. No approved video exists, so the CTA targets architecture.
- **Verification:** Focused overview unit suite passed 6 cases (exit 0), covering server-rendered content, artifact flags/counts, native disclosures and conditional media semantics. Browser smoke and lint/typecheck/build await user output.
- **Blockers / Notes:** Added two browser flows for keyboard evidence/architecture, accessibility, API isolation and JavaScript-disabled 320px rendering. Visual browser assessment remains unverified; F19 owns deeper integration.

## F17 — Seeker and recruiter redesign (`BLOCKED`)
- **Decisions/Changes:** Replaced the purple presentation with the supplied PDF’s two stories, six local photo crops, shared navigation, swipeable cards, reduced-motion support and a Try V1 route. Recruiter tools and V2/V3 remain previews.
- **Verification:** Combined frontend suite passed 123 cases (Vitest dot, fixtures), typecheck and lint passed. A temporary build using Next’s in-process TypeScript checker passed. No project build config changes.
- **Blockers / Notes:** Standard build exited 1 reading the TypeScript subprocess output. Playwright exited 1 before server startup. Browser appearance, accessibility and physical touch need verification. F19 integration deferred.

## F12 — Try V1 guided workspace redesign (`BLOCKED`)
- **Decisions/Changes:** Integrated sample and personal profile selection, review, preferences, search and playback with an equal split above 52rem and a collapsed mobile technical panel. Kept offline playback explicitly illustrative.
- **Verification:** Shared frontend checks above passed. Temporary jsdom checks exercised sample search and personal text replacement using simulated API responses. No live provider calls.
- **Blockers / Notes:** PostgreSQL fixture setup exited 1. Docker and browser sockets unavailable here. Browser-to-worker integration remains with F19.

## F13 — Results and saved events redesign (`BLOCKED`)
- **Decisions/Changes:** Styled evidence cards, paired results with run-specific counts and added on-demand saved trace inspection when current worker events are unavailable. Kept evidence and feedback behavior.
- **Verification:** Results and evidence tests passed in the shared suite. Two temporary mocked trace checks passed for a matching and a mismatched run. Final typecheck, focused lint and alternate build passed.
- **Blockers / Notes:** Browser and real PostgreSQL gates blocked as above. No fresh search quality or deployment verification. F19 integration deferred.
