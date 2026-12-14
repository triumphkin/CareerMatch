// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import profile from "../../../tests/fixtures/web/sample_profile.json";
import sessionFixture from "../../../tests/fixtures/web/session.json";
import deletionFixture from "../../../tests/fixtures/web/deletion_pending.json";
import capabilities from "../../../tests/fixtures/web/capabilities.json";
import { handleGateway } from "@/lib/server/gateway";
import { uploadLimits } from "@/lib/api/schemas";

const config = { publicOrigin: "https://cm.test", upstream: "http://127.0.0.1:99",
  serviceToken: "sentinel_service_credential_for_gateway_test", secureCookies: true };
const sessionToken = "s".repeat(43);
const receiptToken = "r".repeat(43);
const key = "k".repeat(32);
const session = { ...sessionFixture.payload, created_at: "2020-01-01T00:00:00Z", expires_at: "2099-01-01T00:00:00Z" };

function req(path: string, init: RequestInit = {}) {
  return new Request(`${config.publicOrigin}/api/cm${path}`, init);
}

function upload(body: BodyInit, headers: HeadersInit = {}) {
  return req("/profiles", { method: "POST", body, headers: {
    origin: config.publicOrigin, cookie: `cm_session=${sessionToken}`, "idempotency-key": key, ...headers,
  } });
}

function pdf(size: number, name = "Example", type = "application/pdf") {
  const bytes = new Uint8Array(size).fill(65);
  bytes.set(new TextEncoder().encode("%PDF-"));
  const form = new FormData();
  form.set("name", name);
  form.set("file", new File([bytes], "resume.pdf", { type }));
  return form;
}

describe("gateway boundary", () => {
  it.each([
    ["wrong origin", req("/sessions", { method: "POST", headers: { origin: "https://other.test" } }), 403],
    ["traversal", req("/profiles/%2E%2E%2Fcapabilities"), 404],
    ["absolute target", req("/https://elsewhere.test"), 404],
    ["forged session", req("/session", { headers: { "x-cm-session-token": sessionToken } }), 401],
    ["stale cookie scope", upload(pdf(10), { "x-cm-session-scope": "stale" }), 401],
    ["malformed JSON", upload("{", { "content-type": "application/json" }), 422],
    ["unknown fields", upload('{"name":"ok","raw_text":"ok","extra":1}', { "content-type": "application/json" }), 422],
    ["oversized metadata", upload(pdf(10, "X".repeat(201))), 422],
    ["wrong MIME", upload(pdf(10, "ok", "image/png")), 415],
    ["oversized file", upload(pdf(uploadLimits.max_pdf_bytes + 1)), 413],
    ["over total without length", upload(new Uint8Array(uploadLimits.max_request_bytes + 1), { "content-type": "application/json" }), 413],
    ["over total with forged length", upload(new Uint8Array(uploadLimits.max_request_bytes + 1), { "content-type": "application/json", "content-length": "1" }), 413],
  ] as const)("rejects %s before contacting FastAPI", async (_name, input, expected) => {
    const upstream = vi.fn<typeof fetch>();
    const reply = await handleGateway(input, config, upstream);
    expect(reply.status).toBe(expected);
    expect(reply.headers.get("cache-control")).toContain("no-store");
    expect(upstream).not.toHaveBeenCalled();
  });

  it("forwards only trusted headers and intact multipart bytes at the PDF limit", async () => {
    const input = upload(pdf(uploadLimits.max_pdf_bytes, "x".repeat(200)), {
      "x-cm-service-token": "forged", "x-cm-session-token": "forged", "x-cm-client-ip": "127.0.0.1",
    });
    const upstream = vi.fn<typeof fetch>().mockResolvedValue(Response.json(profile.payload, { status: 201 }));
    expect((await handleGateway(input, config, upstream)).status).toBe(201);
    const [url, init] = upstream.mock.calls[0]!;
    const forwarded = new Request(url, init);
    expect(forwarded.url).toBe(`${config.upstream}/web/v1/profiles`);
    expect(forwarded.headers.get("content-type")).toBe(input.headers.get("content-type"));
    expect(forwarded.headers.get("x-cm-service-token")).toBe(config.serviceToken);
    expect(forwarded.headers.get("x-cm-session-token")).toBe(sessionToken);
    expect(forwarded.headers.get("x-cm-client-ip")).toBeNull();
    expect(forwarded.headers.get("idempotency-key")).toBe(key);
    const file = (await forwarded.formData()).get("file");
    expect(typeof file === "object" && file?.size).toBe(uploadLimits.max_pdf_bytes);
  });

  it("keeps credentials in scoped cookies and translates pending deletion", async () => {
    const post = req("/sessions", { method: "POST", headers: { origin: config.publicOrigin } });
    const started = await handleGateway(post, config, vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ session, session_token: sessionToken }, { status: 201 }),
    ));
    expect(await started.json()).toEqual(session);
    expect(started.headers.get("set-cookie")).toMatch(/Path=\/; HttpOnly; SameSite=Lax; Secure; Expires=/);
    const deletion = { ...deletionFixture.payload, expires_at: session.expires_at };
    const upstream = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ deletion, receipt_token: receiptToken }, { status: 202 }))
      .mockResolvedValueOnce(Response.json(deletion));
    const deleting = await handleGateway(req("/session", { method: "DELETE", headers: {
      origin: config.publicOrigin, cookie: `cm_session=${sessionToken}`, "idempotency-key": key,
    } }), config, upstream);
    expect(await deleting.json()).toEqual(deletion);
    expect(deleting.headers.getSetCookie()).toEqual([
      expect.stringContaining("cm_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0"),
      expect.stringContaining("cm_deletion=" + receiptToken + "; Path=/api/cm/session/deletion"),
    ]);
    const headers = { cookie: `cm_deletion=${receiptToken}` };
    expect((await handleGateway(req("/session/deletion", { headers }), config, upstream)).status).toBe(202);
    expect(new Headers(upstream.mock.calls[1]?.[1]?.headers).get("x-cm-deletion-receipt")).toBe(receiptToken);
    expect((await handleGateway(req("/session", { headers }), config, upstream)).status).toBe(401);
  });

  it.each([
    ["redirect", () => Response.redirect("https://elsewhere.test"), 502],
    ["stale capabilities", () => Response.json(capabilities.payload), 502],
    ["invalid JSON", () => new Response("{", { headers: { "content-type": "application/json" } }), 502],
  ] as const)("fails closed on %s", async (_name, reply, status) => {
    const upstream = vi.fn<typeof fetch>().mockImplementation(async () => reply());
    const result = await handleGateway(req("/capabilities"), config, upstream);
    expect(result.status).toBe(status);
    expect(upstream.mock.calls[0]?.[1]).toMatchObject({ redirect: "error", cache: "no-store" });
  });

  it("aborts an upstream request at the gateway deadline", async () => {
    const clock = new AbortController();
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(clock.signal);
    const upstream = vi.fn<typeof fetch>().mockImplementation(async (_url, init) => {
      clock.abort(new DOMException("timed out", "TimeoutError"));
      init?.signal?.throwIfAborted();
      throw new Error("Expected request to be aborted");
    });
    const result = await handleGateway(upload(pdf(10)), config, upstream);
    expect(result.status).toBe(504);
    expect(AbortSignal.timeout).toHaveBeenCalledWith(50_000);
    expect(upstream).toHaveBeenCalledTimes(1);
  });
});
