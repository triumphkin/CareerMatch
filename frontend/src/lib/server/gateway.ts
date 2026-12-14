import { createHmac, randomUUID } from "node:crypto";

import { normalizeError, safeError, safeId } from "@/lib/api/errors";
import type { Code } from "@/lib/api/generated/web-contract";
import {
  BodyLimitError, isDto, jsonBytes, operationKey, readBytes, record, routes,
  secretToken, textInput, uploadLimits,
} from "@/lib/api/schemas";
import type { Endpoint } from "@/lib/api/schemas";

export type GatewayConfig = {
  publicOrigin: string;
  upstream: string;
  serviceToken: string;
  secureCookies: boolean;
};

const prefix = "/api/cm";
const responseLimit = 16 * 1024 * 1024;
const sessionCookie = "cm_session";
const receiptCookie = "cm_deletion";
const receiptPath = "/api/cm/session/deletion";
const pathPatterns = (Object.keys(routes) as Endpoint[]).map((key) => [
  key, new RegExp(`^${key.replace(/\{\w+\}/g, "[A-Za-z0-9_-]{1,128}")}$`),
] as const);

class GatewayError extends Error {
  constructor(readonly status: number, readonly code: Code) { super(code); }
}

function readCookie(request: Request, name: string) {
  const values: string[] = [];
  for (const item of request.headers.get("cookie")?.split(";") ?? []) {
    const entry = item.trim();
    if (entry.startsWith(`${name}=`)) values.push(entry.slice(name.length + 1));
  }
  const value = values[0];
  return values.length === 1 && value && secretToken.test(value) ? value : undefined;
}

function cookie(name: string, value: string, path: string, secure: boolean, expires?: string) {
  const expiry = expires === undefined ? "; Max-Age=0" : `; Expires=${new Date(expires).toUTCString()}`;
  return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}${expiry}`;
}

function headersFor(requestId: string) {
  return new Headers({
    "cache-control": "private, no-store, max-age=0",
    "x-content-type-options": "nosniff",
    "x-request-id": requestId,
  });
}

function response(value: unknown, status: number, headers: Headers) {
  return Response.json(value, { status, headers });
}

function endpointFor(request: Request, url: URL) {
  // Match only the raw ASCII path namespace. Encoded delimiters, extra
  // slashes and unexpected segments never become private upstream targets.
  return pathPatterns.find(([, pattern]) => pattern.test(`${request.method} ${url.pathname.slice(prefix.length)}`))?.[0];
}

function queryFor(key: Endpoint, url: URL) {
  const params = new URLSearchParams();
  if (!url.search) return "";
  if (key !== "GET /search-tasks/{task_id}/events" && key !== "GET /searches/{run_id}/trace") {
    throw new GatewayError(422, "invalid_request");
  }
  if (url.search.length > 100) throw new GatewayError(422, "invalid_request");
  for (const [name, value] of url.searchParams) {
    if (params.has(name) || !/^\d{1,10}$/.test(value)
      || (name === "after_seq" ? Number(value) > 2_147_483_647
        : name !== "limit" || Number(value) < 1 || Number(value) > 100)) {
      throw new GatewayError(422, "invalid_request");
    }
    params.set(name, String(Number(value)));
  }
  return `?${params.toString()}`;
}

function badInput(): never { throw new GatewayError(422, "invalid_request"); }

function declaredLength(request: Request, limit: number) {
  const value = request.headers.get("content-length");
  if (value === null) return;
  if (!/^\d{1,16}$/.test(value)) badInput();
  const length = Number(value);
  if (length > limit) throw new GatewayError(limit === 0 ? 422 : 413, limit === 0 ? "invalid_request" : "upload_too_large");
  return length;
}

async function validateMultipart(bytes: Uint8Array<ArrayBuffer>, contentType: string) {
  let form: FormData;
  try {
    form = await new Response(bytes, { headers: { "content-type": contentType } }).formData();
  } catch {
    badInput();
  }
  const [name, file] = [form.get("name"), form.get("file")];
  if (Array.from(form.keys()).length !== 2 || typeof name !== "string" || !textInput(name, uploadLimits.max_name_chars)
    || file === null || typeof file === "string" || file.size === 0) badInput();
  if (file.size > uploadLimits.max_pdf_bytes) throw new GatewayError(413, "upload_too_large");
  if (file.type !== "application/pdf") throw new GatewayError(415, "unsupported_media_type");
  const signature = await file.slice(0, 5).text();
  if (signature !== "%PDF-") badInput();
}

async function bodyFor(request: Request, key: Endpoint, signal: AbortSignal) {
  const schema = routes[key].request;
  const limit = schema === null ? 0 : uploadLimits.max_request_bytes;
  const length = declaredLength(request, limit);
  const encoding = request.headers.get("content-encoding");
  if (encoding && encoding.toLowerCase() !== "identity") throw new GatewayError(415, "unsupported_media_type");
  const contentType = request.headers.get("content-type") ?? "";
  const media = contentType.split(";", 1)[0]?.trim().toLowerCase();
  const multipart = schema === "ProfileTextInput|ProfilePDFInput" && media === "multipart/form-data";
  if (schema && media !== "application/json" && !multipart) throw new GatewayError(415, "unsupported_media_type");
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = await readBytes(request.body, limit, signal);
  } catch (error) {
    if (error instanceof BodyLimitError) throw new GatewayError(limit === 0 ? 422 : 413, limit === 0 ? "invalid_request" : "upload_too_large");
    if (signal.aborted) throw error;
    badInput();
  }
  if (length !== undefined && bytes.length !== length) badInput();
  if (schema === null) return;
  if (multipart) await validateMultipart(bytes, contentType);
  else {
    let value: unknown;
    try { value = jsonBytes(bytes); } catch { badInput(); }
    if (!isDto(schema === "ProfileTextInput|ProfilePDFInput" ? "ProfileTextInput" : schema, value)) badInput();
  }
  return { bytes, contentType };
}

const jsonMedia = (value: string | null) => value?.split(";", 1)[0]?.trim().toLowerCase() === "application/json";

function boundToRoute(key: Endpoint, path: string, value: Record<string, unknown>) {
  const [, resource, id] = path.split("/");
  if (key === "GET /profile-operations/{operation_id}") return value.operation_id === id;
  if (resource === "profiles" && id && key !== "POST /profiles/sample") return value.profile_id === id;
  if (resource === "search-tasks" && id) return value.task_id === id;
  if (resource === "searches") return value.run_id === id;
  return true;
}

function paginate(key: Endpoint, query: string, value: unknown) {
  const params = new URLSearchParams(query);
  const after = Number(params.get("after_seq") ?? 0);
  const limit = Number(params.get("limit") ?? 100);
  if (key === "GET /search-tasks/{task_id}/events" && isDto("EventPage", value)) {
    if (value.after_seq !== after) throw new GatewayError(502, "internal_error");
    const events = value.events.slice(0, limit);
    return { ...value, events, next_after_seq: events.at(-1)?.seq ?? after,
      has_more: value.has_more || value.events.length > limit };
  }
  return value;
}

export async function handleGateway(request: Request, config: GatewayConfig | undefined, transport = fetch) {
  const requestId = randomUUID();
  const headers = headersFor(requestId);
  const url = new URL(request.url);
  const key = url.pathname.startsWith(`${prefix}/`) ? endpointFor(request, url) : undefined;
  const failure = (status: number, code: Code) => {
    const id = headers.get("x-request-id") ?? requestId;
    return response(safeError(code, id), status, headers);
  };
  if (!key) return failure(404, "not_found");
  if (!config) return failure(503, "execution_disabled");
  if (request.method !== "GET" && (request.headers.get("origin") !== config.publicOrigin
    || ["cross-site", "same-site"].includes(request.headers.get("sec-fetch-site") ?? ""))) {
    return failure(403, "service_forbidden");
  }
  const route = routes[key];
  const path = url.pathname.slice(prefix.length);
  const session = readCookie(request, sessionCookie);
  const receipt = readCookie(request, receiptCookie);
  if (route.authority === "session" && !session) return failure(401, "session_required");
  if (route.authority === "deletion_receipt" && !receipt) return failure(404, "not_found");
  const deadline = AbortSignal.timeout(key === "POST /profiles" ? 50_000 : 12_000);
  const signal = AbortSignal.any([request.signal, deadline]);
  const upstream = new Headers({ "accept": "application/json", "x-cm-service-token": config.serviceToken, "x-request-id": requestId });
  const stamp = (token: string) => createHmac("sha256", config.serviceToken).update("session-scope\0").update(token).digest("hex");
  if (session && (route.authority === "session" || key === "POST /sessions")) {
    upstream.set("x-cm-session-token", session);
    const scope = stamp(session);
    const expected = request.headers.get("x-cm-session-scope");
    if (route.authority === "session" && key !== "GET /session" && expected !== null && expected !== scope) {
      return failure(401, "session_required");
    }
    headers.set("x-cm-session-scope", scope);
  }
  if (route.authority === "deletion_receipt" && receipt) upstream.set("x-cm-deletion-receipt", receipt);
  if (route.idempotent) {
    const id = request.headers.get("idempotency-key");
    if (!id || !operationKey.test(id)) return failure(422, "invalid_request");
    upstream.set("idempotency-key", id);
  }
  let dispatched = false;
  try {
    const query = queryFor(key, url);
    const body = await bodyFor(request, key, signal);
    if (body) upstream.set("content-type", body.contentType);
    async function send(pathname: string, method: string, bytes?: Uint8Array<ArrayBuffer>) {
      signal.throwIfAborted();
      dispatched = true;
      return transport(`${config!.upstream}/web/v1${pathname}`, {
        method, headers: upstream, ...(bytes ? { body: bytes } : {}),
        signal, redirect: "error", cache: "no-store",
      });
    }

    // Use the caller's existing session when a second creation races or a
    // successful response body was lost after the cookie was set.
    let existing = false;
    let reply: Response;
    if (key === "POST /sessions" && session) {
      reply = await send("/session", "GET");
      existing = reply.status === 200;
      if (reply.status === 401 || reply.status === 410 || reply.status === 403) {
        const expired = normalizeError(await decode(reply, signal), reply.status, requestId);
        if (["session_required", "session_revoked", "session_expired"].includes(expired.error.code)) {
          upstream.delete("x-cm-session-token");
          reply = await send(path, request.method);
        } else {
          return failure(503, "execution_disabled");
        }
      }
    } else {
      const cursor = new URLSearchParams(query).get("after_seq");
      const upstreamQuery = key === "GET /search-tasks/{task_id}/events" && cursor !== null
        ? `?after_seq=${cursor}` : "";
      reply = await send(path + upstreamQuery, request.method, body?.bytes);
    }

    const headerId = reply.headers.get("x-request-id");
    const upstreamId = safeId(headerId) ? headerId : requestId;
    const payload = await decode(reply, signal);
    headers.set("x-request-id", upstreamId);
    if (!reply.ok) {
      if (reply.status < 400 || reply.status > 599) return failure(502, "internal_error");
      const error = normalizeError(payload, reply.status, upstreamId);
      if (error.error.code === "service_forbidden") return failure(503, "execution_disabled");
      if (error.retry_after_seconds) headers.set("retry-after", String(error.retry_after_seconds));
      headers.set("x-request-id", error.request_id);
      if (route.authority === "deletion_receipt" && reply.status === 404) {
        headers.append("set-cookie", cookie(receiptCookie, "", receiptPath, config.secureCookies));
      }
      return response(error, reply.status, headers);
    }

    if (existing && isDto("SessionView", payload)) {
      if (Date.parse(payload.expires_at) <= Date.now()) return failure(502, "internal_error");
      return response(payload, 201, headers);
    }
    if (!(route.statuses as readonly number[]).includes(reply.status) || !isDto(route.response, payload)) {
      return failure(502, "internal_error");
    }
    if (key === "POST /sessions" && isDto("SessionCreated", payload)) {
      if (Date.parse(payload.session.expires_at) <= Date.now()) return failure(502, "internal_error");
      headers.append("set-cookie", cookie(sessionCookie, payload.session_token, "/", config.secureCookies, payload.session.expires_at));
      headers.set("x-cm-session-scope", stamp(payload.session_token));
      return response(payload.session, reply.status, headers);
    }
    if (key === "DELETE /session" && isDto("DeletionReceipt", payload)) {
      const pending = payload.deletion.status === "pending";
      if (pending !== (reply.status === 202) || Date.parse(payload.deletion.expires_at) <= Date.now()) {
        return failure(502, "internal_error");
      }
      headers.append("set-cookie", cookie(sessionCookie, "", "/", config.secureCookies));
      headers.append("set-cookie", cookie(receiptCookie, pending ? payload.receipt_token : "", receiptPath,
        config.secureCookies, pending ? payload.deletion.expires_at : undefined));
      return response(payload.deletion, reply.status, headers);
    }
    if (key === "GET /session/deletion" && isDto("DeletionStatus", payload)) {
      if (payload.status === "deleted") headers.append("set-cookie", cookie(receiptCookie, "", receiptPath, config.secureCookies));
      return response(payload, payload.status === "pending" ? 202 : 200, headers);
    }
    if (!record(payload) || !boundToRoute(key, path, payload) || (key === "GET /session" && isDto("SessionView", payload)
      && Date.parse(payload.expires_at) <= Date.now())) return failure(502, "internal_error");
    if (key === "GET /searches/{run_id}/trace" && query && isDto("TraceResponse", payload)) {
      // The snapshot contains the first page. Read later committed events
      // through the task whose identity was pinned in that snapshot.
      const cursor = Number(new URLSearchParams(query).get("after_seq") ?? 0);
      let page: unknown = payload.page;
      if (cursor !== payload.page.after_seq) {
        const next = await send(`/search-tasks/${payload.task_id}/events?after_seq=${cursor}`, "GET");
        page = await decode(next, signal);
        if (!next.ok || !isDto("EventPage", page)) return failure(502, "internal_error");
      }
      const trace = { ...payload, page: paginate("GET /search-tasks/{task_id}/events", query, page) };
      if (!isDto("TraceResponse", trace)) return failure(502, "internal_error");
      return response(trace, reply.status, headers);
    }
    return response(paginate(key, query, payload), reply.status, headers);
  } catch (error) {
    if (error instanceof GatewayError) return failure(error.status, error.code);
    if (signal.aborted) return failure(504, "deadline_exceeded");
    return dispatched ? failure(502, "internal_error") : failure(422, "invalid_request");
  }
}

async function decode(reply: Response, signal: AbortSignal): Promise<unknown> {
  if (!jsonMedia(reply.headers.get("content-type"))) {
    void reply.body?.cancel().catch(() => undefined);
    return;
  }
  try { return jsonBytes(await readBytes(reply.body, responseLimit, signal)); }
  catch (error) { if (signal.aborted) throw error; }
}
