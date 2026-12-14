// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import session from "../../../tests/fixtures/web/session.json";
import task from "../../../tests/fixtures/web/queued_task.json";
import { createApiClient } from "@/lib/api/client";
import { createMutations } from "@/lib/api/mutations";
import { messages } from "@/lib/api/schemas";

const scope = "a".repeat(64);
const key = "k".repeat(32);
const headers = { "x-cm-session-scope": scope };
const search = {
  profile_id: "profile_fixture_001", expected_profile_version: 2,
  expected_preference_version: 1, user_query: "AI internships",
  source_mode: "synthetic", system_variant: "multi_agent",
} as const;

describe("typed client", () => {
  it.each([
    [409, "idempotency_conflict", {}],
    [429, "quota_exceeded", { retry_after_seconds: 60 }],
    [502, "provider_unavailable", {}],
    [503, "execution_disabled", {}],
    [504, "deadline_exceeded", {}],
  ] as const)("normalizes %s and does not retry a paid POST", async (status, code, details) => {
    const upstream = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(session.payload, { headers }))
      .mockResolvedValueOnce(Response.json({
        error: { code, message: "private upstream error" }, request_id: "safe_id", ...details,
      }, { status }));
    const client = createApiClient(upstream);
    await client.call("GET /session", {});
    await expect(client.call("POST /profiles", { key, body: { name: "Test", raw_text: "test" } }))
      .rejects.toMatchObject({ status, code, message: messages[code], details: { request_id: "safe_id" } });
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("retries a lost search response with the same key and serialized body", async () => {
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(session.payload, { headers }))
      .mockRejectedValueOnce(new TypeError("connection closed"))
      .mockResolvedValueOnce(Response.json(task.payload, { status: 202, headers }));
    const client = createApiClient(transport);
    await client.call("GET /session", {});
    expect((await client.call("POST /search-tasks", { key, body: search })).task_id).toBe(task.payload.task_id);
    for (const [url, init] of transport.mock.calls.slice(1)) {
      expect(url).toBe("/api/cm/search-tasks");
      expect(new Headers(init?.headers).get("idempotency-key")).toBe(key);
      expect(init?.body).toBe(JSON.stringify(search));
    }
  });

  it("retries GET after a transient failure and clears private scope on expiry", async () => {
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(session.payload, { headers }))
      .mockResolvedValueOnce(new Response("<html>bad gateway</html>", { status: 502 }))
      .mockResolvedValueOnce(new Response(null, { status: 410 }));
    const client = createApiClient(transport);
    const observe = vi.fn<(value: string | undefined) => void>();
    client.observeSession(observe);
    await client.call("GET /session", {});
    await expect(client.call("GET /search-tasks/{task_id}", { params: { task_id: task.payload.task_id } }))
      .rejects.toMatchObject({ code: "session_expired" });
    expect(transport).toHaveBeenCalledTimes(3);
    expect(observe.mock.calls).toEqual([[scope], [undefined]]);
  });

  it("coalesces explicit starts and discards an in-flight response after a cookie change", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(session.payload, { status: 201, headers }));
    const client = createApiClient(transport);
    const { startSession } = createMutations(client);
    const first = startSession();
    expect(startSession()).toBe(first);
    await first;
    const { promise, resolve } = Promise.withResolvers<Response>();
    transport.mockReturnValueOnce(promise)
      .mockResolvedValueOnce(Response.json(session.payload, { headers: { "x-cm-session-scope": "b".repeat(64) } }));
    const oldRequest = client.call("GET /search-tasks/{task_id}", { params: { task_id: task.payload.task_id } });
    const check = expect(oldRequest).rejects.toMatchObject({ code: "session_required" });
    await client.call("GET /session", {});
    resolve(Response.json(task.payload, { headers }));
    await check;
  });
});
