# F01 acceptance fixtures and future integration obligations

Every JSON example in `tests/fixtures/web/` except the frozen core-compatibility snapshot is wrapped with `fixture_only=true`, a disclaimer, a `contract` name and a `payload`. These are fictional transport examples. No fixture is a measured evaluation, live provider response or production fallback. URLs use `example.invalid`; sample people/companies are fictional. Do not publish the fixture folder wholesale.

`tests/test_contracts_web.py` validates every fixture, ensures every exported root has a fixture, rejects unknown root/nested event fields, verifies deterministic export/check behavior and checks unchanged core/ORM schema signatures. Table entries distinguish current contract validation from future implementation verification.

| Requirement / state | Fixture(s) | F01 automated coverage | Runtime/browser obligation not proved by F01 |
| --- | --- | --- | --- |
| Capabilities expose synthetic versus unavailable live listings | `capabilities.json` | Fixed limits, source enum, availability/reason and readiness consistency | Real configuration/admission/kill switch; no model health probe |
| Name and one text/PDF input | `text_input.json`, `pdf_input_metadata.json` | Required fields, nonblank/bounded text, strict shape | Byte streaming, multipart duplicates/MIME/PDF parser, page/render/memory deadlines |
| Long Unicode and malicious markup | `text_input.json`, source excerpts in `evidence_snapshot.json` | Exact text round-trip including combining characters and markup | Escaped rendering, selection/line wrapping, no HTML execution or prompt-instruction obedience |
| No-call fictional sample | `sample_input.json`, `sample_profile.json` | Sample ID/origin and absent extraction operation | Owned clone, no paid extraction, independent sessions |
| Confirmed profile/current preferences | `confirmed_profile.json`, `preferences.json` | Evidence/profile identity, preference consistency, legacy field compatibility | DB commit/restore, no cross-session access |
| Evidence selection and self-reports | `confirmation.json`, `sample_profile.json` | Null/all versus empty/none semantics, duplicate rejection, self-reported provenance | Delete only unselected draft evidence; one-time atomic confirmation; no duplicate statements on retry |
| Versioned partial preferences | `preference_patch.json`, `version_conflict.json` | Required expected version, typed partials, false/empty-list preservation, safe conflict details | Locked compare/update, preserve local drafts, deliberate reapply |
| Session and gateway-only authority | `session.json`, `session_created_gateway_only.json` | Expiry format/order, strict shape; secret field excluded from repr | Cookie flags, token hashing, service/Origin boundary, ownership checks; browser response strips token |
| Owned extraction preview | `extraction_preview.json` | Explicit availability/truncation/source, bounded text | True extracted source, no-store, no evidence-concatenation substitution |
| Lost/ambiguous extraction | `extraction_pending.json`, `extraction_indeterminate.json` | Status/profile/error/polling consistency, no automatic retry | Durable key/digest, concurrent duplicate suppression, child deadline, no late write |
| Search admission/pinned versions | `search_input.json`, `queued_task.json` | Query/version/timeout/source bounds and queued invariants | Atomic queue/quota admission; exact same-key task response; confirmed profile required |
| Running/interrupted task | `running_task.json`, `interrupted_task.json` | Safe reason, terminal mapping, timestamps, no terminal polling | Single worker ownership, stop-before-start reconciliation, child termination and conditional writes |
| Cancellation race/terminal immutability | Valid task variants constructed from labelled fixtures | Terminal mapping, no outgoing terminal edges; completion after cancel request permitted | DB lock race winner, cancellation acknowledgement only after child stops |
| Real committed progress and pagination | `event.json`, `events_with_gap.json`, `trace.json` | Allowlisted recursive fields, sequence order, task/run scope, page bound, gaps permitted | Separate commits visible while running; bounded reads; client deduplication and reconnect |
| Pass/unknown/reject buckets | `pass_unknown_reject.json` | Decision/bucket consistency, five gates, acceptance never overrides fail/unknown | Actual deterministic gate/ranking pipeline, finite scores displayed without hiring percentages |
| Successful empty result | `empty_result.json` | Completed status with zero shortlist/review/reject entries | Distinct empty-state UI, refinement affordance |
| Review-only result | `review_only.json` | Review bucket retained despite empty shortlist | Review-needed explanation, not “no jobs found” |
| Partial result/incomplete usage | `partial_result.json` | Results retained, unknown totals null rather than fake zero | Partial banner, real receipts/subtotals handled without invented totals |
| Failed search | `failed_result.json` | Failure distinct from successful empty state | Safe failure display, preserved usable input, deliberate retry only |
| Pinned evidence and exact sources | `evidence_snapshot.json`, `illustrative_replay.json` | Exact IDs, hash syntax, job/profile/version scope, source excerpt retention | Snapshot before matching; immutable historical sources; authorization |
| Missing citation | `missing_citation.json` | Missing reference explicitly diagnosed; no substituted source; absent diagnosis rejected | Visible “Source unavailable”, keyboard-accessible inspector, no guessed excerpt |
| Source versus execution mode | `illustrative_replay.json` plus hypothetical schema-boundary inputs | Reject generic “live”; recorded-real requires recording/model provenance and no mock | Real adapter provenance, recorded/fresh labels, no hidden fixture fallback |
| Feedback | `feedback_input.json`, `feedback_response.json` | Run/job/relevance shapes and IDs | Owned returned-job membership, persistent idempotent write, undo/mark-unsaved on failure |
| Deletion pending and complete | `deletion_pending.json`, `deletion_complete.json`, `deletion_receipt_gateway_only.json` | No private fields, drained/timestamp/poll consistency, receipt not session DTO | Revocation/late-write fences, private data cleanup, narrowly scoped receipt, duplicate response reconciliation |
| Honest evaluation coverage/missingness | `evaluation_shape_only.json` | Nonfinite rejection, exact ratio counts, no null-to-zero conversion, no false final eligibility | F14 must validate saved real source flags/hash/coverage and all final-report criteria; fixture never published |
| Core compatibility | `core_compatibility.json` | All existing Pydantic field schemas and eight ORM table column signatures unchanged | Legacy HTTP/DB regression and later deliberate route inventory amendment |
| Generated contracts | `web-contract.generated.json` | Stable sorted output, all references resolve, check fails if stale/missing, no rewrite on check | F09/F23 actual registered OpenAPI and behavior comparison |
| Reducer restoration/navigation/stale responses | `state-transitions.md`, profile/task/result fixtures | Valid transport representations available | Reducer event tests and browser history/reload/interruption/focus tests in later steps |

## Fixture source fidelity

Job source excerpts are fictional sentences preserved byte-for-byte, including hostile markup as inert text. Candidate evidence IDs use real backend patterns; user statements retain `self_reported` and project descriptions are not promoted to independently verified evidence. Fixtures with complete sources resolve all cited IDs. The missing-citation fixture deliberately references `job_001_ex_99` and includes exactly that unavailable-reference diagnostic.

The evaluation-shape fixture contains hypothetical schema metadata and **no measured values or completed attempts**. Do not interpret `is_live_run=true` within a labelled boundary-test payload as actual execution. Recorded/fresh provenance tests are also hypothetical validator inputs; no provider is called.

## Verification boundary

F01's gate is the new/legacy contract suites, exporter, exporter `--check`, and `git diff --check`. Lint and focused legacy validator/constraint regressions are additional checks. No DB, browser, frontend build or live Gemini test is required for this step. No fixture/test assertion is weakened when such infrastructure is unavailable. The step report records actual results; this matrix describes required acceptance behavior, not completed runtime features.
