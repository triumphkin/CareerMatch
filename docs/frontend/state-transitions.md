# Demo reducer contract — F01 (planned, no reducer implemented)

Keep editable draft, confirmed profile/preferences, active task and selected historical run separate. Server objects are authoritative only for their matching IDs/versions. The four routes (`/`, `/demo`, `/evaluation`, `/about`) share active session/workspace state; route navigation is not a demo-state transition or a cancellation request.

## State and correlation

Freeze these workflow states: `start`, `uploading`, `reviewing`, `confirming`, `ready`, `submitting`, `queued`, `running`, `results`, `recoverable_error`, `expired`.

The future reducer carries: current session identity/expiry; draft name/text/file references and dirty flag; confirmed `ProfileView`/preferences; active extraction operation and mutation key; active task ID/run ID and latest event cursor; selected result run ID; pending mutation identity; last safe error; and a return-state marker for recoverable errors. Increment a local operation generation on deliberate replacement/reset. Never place raw inputs, authority tokens, private evidence or run authority in URL/localStorage; tokens stay in HttpOnly cookies. File/blob references are local and lost on reload; never pretend a PDF is restored from a filename.

Accept an async response only when its captured session generation, operation identity and resource IDs match the operation it answers. A stale response may be cached under its own immutable run ID but cannot overwrite current drafts, preferences, active task or selected historical result. An older preference version cannot replace a newer version. Ignore duplicate/older event sequences without inventing missing events. Fetch current owned state after reconnection rather than replaying a mutation.

## Transition table

| Current state | Event and prerequisites | Next state | Effect / invariant |
| --- | --- | --- | --- |
| `start` | User starts a session; no existing valid session | `start` | Establish cookie/session once; capability GET is safe and does not invoke a model |
| `start` / `reviewing` / `ready` / `results` | User edits draft | Same state | Change draft only; mark dirty; never mutate confirmed evidence or historical snapshots |
| `start` / `reviewing` / `ready` / `results` | Deliberate submit; valid name and exactly one source, session active, extraction ready, no conflicting pending mutation | `uploading` | Capture draft generation and one idempotency key; disable duplicate submission |
| `start` / `reviewing` / `ready` / `results` | Deliberate fictional sample load; session active and sample available | `uploading` | Submit sample-clone operation once; no model call; label fictional input |
| `uploading` | Matching profile response succeeds | `reviewing` | Install draft profile/evidence and preview provenance; no auto-confirm/search |
| `uploading` | Response lost or 409 operation pending | `uploading` | Retry exact request/key to obtain operation ID if needed, then poll owned operation; do not issue another extraction |
| `uploading` | Operation succeeds on reconciliation | `reviewing` | Fetch returned owned profile; preserve source identity; stop polling |
| `uploading` | Known failure / terminal indeterminate | `recoverable_error` | Keep local draft; show safe error and uncertain billing honestly; no automatic paid retry |
| `reviewing` | Accept/reject evidence or stage self-report | `reviewing` | Keep choices local. No arbitrary rewriting of extracted facts or excerpts |
| `reviewing` | Explicit confirmation; valid preferences and scoped evidence choices | `confirming` | One idempotency key; retain draft until committed acknowledgement/reconciliation |
| `confirming` | Matching confirmation response | `ready` | Store confirmed profile and returned preference/profile versions; clear staged skills only now |
| `confirming` | Lost response | `confirming` | Retry same confirmation/key; fetch owned profile to reconcile; never append statements again under a new key |
| `ready` / `results` | Edit preferences | Same state | Keep local draft and dirty flag, separately from last committed server version |
| `ready` / `results` | Explicit save preferences; no pending preference mutation | Same state with pending-save flag | PATCH with required expected version and one key; block search until resolved |
| `ready` / `results` | Matching preference save succeeds | Same state | Install returned version; clear only the submitted draft generation's dirty flag |
| Any state with preference save pending | 409 preference/profile conflict | `recoverable_error` | Preserve local draft, fetch current state, show differences; require deliberate reapply with new version/key |
| `ready` / `results` | Search click; confirmed owned profile, current committed versions, no unsaved prefs or pending mutation, synthetic source available, fresh execution available | `submitting` | Freeze input versions and one key; keep any selected historical result inspectable |
| `submitting` | 202 admission response | `queued` or `running` or terminal state | Install returned task/run identity; same-key replay may already return terminal snapshot; do not assume it is still queued |
| `submitting` | Lost admission response | `submitting` | Retry same body/key to recover task identity. No new key, duplicate task or inferred failure |
| `submitting` | Queue/quota/disabled rejection | `recoverable_error` | No assumed admission; keep profile/preferences; honor Retry-After; no automatic paid retry |
| `queued` | Matching committed task/event reports running | `running` | Show actual stage, start polling cursor; no simulated countdown/stage completion |
| `queued` / `running` | Poll disconnect/network error | Same state plus disconnected flag | Keep last known task/stage; bounded GET retries; connection loss is not task failure or cancellation |
| `queued` / `running` | User cancels | Same reducer state plus cancellation-pending flag | POST cancel once/key; map server `cancelling` to cancellation-pending; wait for stopped/terminal state |
| `queued` / `running` | Task completed/partial | `results` | Fetch exact run and pinned evidence. Select it only if user still follows that task; retain any explicitly selected historical result |
| `queued` / `running` | Task failed/timed_out/cancelled | `recoverable_error` | Display precise safe terminal outcome; inspect persisted partial data only if provided; do not treat failure as a successful empty result |
| `results` | Inspect evidence, switch result bucket or historical run | `results` | Load authorized run-pinned sources; unresolved citations show “Source unavailable”; no nearest-ID substitution |
| `results` | Feedback submission | `results` | One key per intended feedback; validate returned job; undo optimistic state/mark unsaved on failure |
| `recoverable_error` | Explicit resume/correction with appropriate prerequisites | Stored safe return state | Preserve usable inputs. Only explicit new intent creates a new operation/key; indeterminate work never resumes automatically |
| Any private state | Session expired/revoked | `expired` | Cancel GET polling, clear private query caches and local draft/evidence/result state; server owns work cancellation/cleanup |
| `expired` | Explicit start again | `start` | New anonymous session; old IDs/tokens cannot regain access |

Server terminal task transitions are frozen in `TASK_TRANSITIONS`; all terminal states have no outgoing transitions. A completion committed before cancellation wins may be reported after the cancel click. The UI must display that actual terminal result, not force a fabricated cancelled state.

## Restoration, navigation and unsaved work

| Situation | Required behavior |
| --- | --- |
| Reload with valid session | GET `/session`, then owned current profile/task/selected run. Restore from committed state. Draft file/text that was never saved is not recoverable |
| Restored unconfirmed profile | Enter `reviewing`; load evidence and bounded preview, clearly labelling unavailable/truncated preview |
| Restored confirmed profile without active task | Enter `ready`, or `results` when an authorized selected historical run exists |
| Restored queued/running/cancelling task | Enter `queued`/`running`, preserving cancellation flag and event cursor; never re-POST search |
| Restored failed/partial/completed task | Map by actual terminal state; fetch persisted result if available. Do not infer status from elapsed time |
| Navigate among four app routes | Preserve active workspace/poll identity through shared state. Navigation never restarts extraction/search and never auto-cancels |
| App-route navigation with unsaved draft | Preserve draft without needless prompts. Warn only before a deliberate discard, workspace replacement or leaving the application where state cannot survive |
| Browser Back/Forward | Restore route and selected public view; never encode private input/token in history URLs or dispatch a mutation from history changes |
| Select a historical run during active work | Keep `selected_run_id` independent of `active_task.run_id`; background completion updates cache/badge without stealing selection/focus |
| Old response arrives after new session/draft/run selection | Reject it for current-state installation using captured generation and IDs; do not wipe newer errors or drafts |
| Same-version response after a local edit | Update corresponding confirmed snapshot if appropriate; preserve newer local draft generation/dirty flag |
| Network retries | At most three GET attempts with bounded backoff; do not retry 401/403/404/410 automatically. Retry-After controls 429. Mutation retries retain original key and require outcome reconciliation |
| Expiry/deletion during work | Clear normal private state immediately and keep only restricted deletion status where available; backend fences late writes independently |

## Deletion state is separate

Use a small deletion controller (`idle | pending | deleted | status_unavailable`) rather than adding fake search states. Starting deletion revokes session access, clears private UI caches and displays pending status using the receipt cookie. Poll only `/session/deletion`. A pending response is not success; `deleted` requires `work_drained=true` and `deleted_at`. Receipt expiry/loss means status unavailable, not proof that deletion succeeded or failed. Retrying the exact original DELETE can recover its original receipt; no other action with the revoked session is permitted.

## Presentation and accessibility invariants

Transition animation never delays input, error display or task data. Only explicit advance moves focus to the next stage heading. Background progress, restored responses, cancellation completion and historical result updates never steal focus. Announce major stage changes politely; expose actionable errors. Reduced motion preserves identical state transitions and focus behavior. Motion cancellation is not request cancellation.

This table freezes behavior for the later reducer and browser suites. F01 validates transport and fixture invariants only; it does not claim implemented reducer, ownership, worker, browser history, focus, motion or deletion integration behavior.
