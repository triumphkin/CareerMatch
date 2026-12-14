// Imported only by Playwright specifications.
import type { Page } from "@playwright/test";
import capabilities from "../../../../tests/fixtures/web/capabilities.json" with { type: "json" };
import sample from "../../../../tests/fixtures/web/sample_profile.json" with { type: "json" };
import confirmedFixture from "../../../../tests/fixtures/web/confirmed_profile.json" with { type: "json" };
import preview from "../../../../tests/fixtures/web/extraction_preview.json" with { type: "json" };
import sessionFixture from "../../../../tests/fixtures/web/session.json" with { type: "json" };
import taskFixture from "../../../../tests/fixtures/web/queued_task.json" with { type: "json" };
import resultFixture from "../../../../tests/fixtures/web/empty_result.json" with { type: "json" };

export async function mockWorkspace(page: Page) {
  const calls: string[] = [];
  let started = false;
  let profile: typeof sample.payload | typeof confirmedFixture.payload | null = null;
  let submitted = false;
  let polls = 0;
  const session = { ...sessionFixture.payload, active_profile_id: null as string | null, active_task_id: null as string | null,
    expires_at: "2099-01-01T00:00:00Z" };
  const queued = taskFixture.payload;
  const headers = { "x-cm-session-scope": "a".repeat(64), "cache-control": "no-store" };
  await page.route("**/api/cm/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/cm", "");
    calls.push(request.method() + " " + path);
    let status = 200;
    let payload: unknown;
    if (path === "/capabilities") payload = { ...capabilities.payload, fresh_execution: { available: true, reason_code: null },
      fresh_extraction: { available: true, reason_code: null }, provider: { available: true, reason_code: null }, queue: { available: true, reason_code: null }, budget: { available: true, reason_code: null },
      extraction_readiness: { admission_ready: true, deadline_ready: true, deletion_ready: true, idempotency_ready: true },
      upload_limits: { ...capabilities.payload.upload_limits, max_pdf_bytes: 3145728, max_request_bytes: 3670016, max_text_chars: 100000, max_name_chars: 200 } };
    else if (path === "/sessions") { started = true; status = 201; payload = session; }
    else if (path === "/session" && started) payload = session;
    else if (path === "/profiles/sample" || path === "/profiles") { profile = sample.payload; session.active_profile_id = profile.profile_id; payload = profile; status = 201; }
    else if (path.endsWith("/confirm")) { profile = confirmedFixture.payload; payload = profile; }
    else if (path.endsWith("/extraction")) payload = preview.payload;
    else if (path.startsWith("/profiles/")) payload = profile;
    else if (path === "/search-tasks" && request.method() === "POST") { submitted = true; session.active_task_id = queued.task_id; payload = queued; status = 202; }
    else if (path.endsWith("/events")) payload = { task_id: queued.task_id, after_seq: 0, events: [], next_after_seq: 0, has_more: false };
    else if (path.startsWith("/search-tasks/") && submitted) payload = ++polls > 1 ? { ...queued, status: "completed", legacy_status: "completed", active_stage: null, poll_after_ms: null, started_at: queued.created_at, finished_at: queued.created_at } : queued;
    else if (path.startsWith("/searches/")) payload = { ...resultFixture.payload, task_id: queued.task_id, run_id: queued.run_id };
    else { status = path === "/session/deletion" ? 404 : 401; payload = { error: { code: "session_required", message: "Start a session to continue." }, request_id: "test" }; }
    await route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(payload) });
  });
  return calls;
}
