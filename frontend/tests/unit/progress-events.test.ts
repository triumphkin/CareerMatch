// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import sessionFixture from "../../../tests/fixtures/web/session.json";
import taskFixture from "../../../tests/fixtures/web/queued_task.json";
import capsFixture from "../../../tests/fixtures/web/capabilities.json";
import resultFixture from "../../../tests/fixtures/web/empty_result.json";
import { createApiClient } from "@/lib/api/client";
import { createWorkspace } from "@/features/workspace/controller";

const controllers: ReturnType<typeof createWorkspace>[] = [];
afterEach(() => { controllers.forEach((controller) => controller.dispose()); vi.useRealTimers(); });

it("restores an existing task, polls through completion, and never reposts it", async () => {
  vi.useFakeTimers();
  let polls = 0;
  const queued = taskFixture.payload;
  const completed = { ...queued, status: "completed", legacy_status: "completed", active_stage: null,
    poll_after_ms: null, started_at: queued.created_at, finished_at: queued.created_at };
  const session = { ...sessionFixture.payload, active_profile_id: null, active_task_id: queued.task_id,
    expires_at: new Date(Date.now() + 60000).toISOString() };
  const headers = { "x-cm-session-scope": "a".repeat(64) };
  const transport = vi.fn<typeof fetch>().mockImplementation(async (address, init) => {
    expect(init?.method).toBe("GET");
    const path = String(address);
    if (path.endsWith("/capabilities")) return Response.json({ ...capsFixture.payload, upload_limits: { ...capsFixture.payload.upload_limits, max_pdf_bytes: 3145728, max_request_bytes: 3670016, max_text_chars: 100000, max_name_chars: 200 } });
    if (path.endsWith("/session")) return Response.json(session, { headers });
    if (path.endsWith("/events?after_seq=0")) return Response.json({ task_id: queued.task_id, after_seq: 0, events: [], next_after_seq: 0, has_more: false }, { headers });
    if (path.includes("/search-tasks/")) return Response.json(++polls === 1 ? queued : completed, { headers });
    if (path.includes("/searches/")) return Response.json({ ...resultFixture.payload, task_id: queued.task_id, run_id: queued.run_id }, { headers });
    throw new Error("Unexpected request");
  });
  const controller = createWorkspace(createApiClient(transport)); controllers.push(controller);
  await controller.restore();
  await vi.advanceTimersByTimeAsync(1100);
  expect(controller.getSnapshot().task?.status).toBe("completed");
  const count = transport.mock.calls.length;
  await vi.advanceTimersByTimeAsync(5000);
  expect(transport).toHaveBeenCalledTimes(count);
});
