import { ApiError, normalizeError, safeError, safeId } from "./errors";
import type { Code } from "./generated/web-contract";
import {
  identifier, isDto, jsonBytes, operationKey, readBytes, routes,
} from "./schemas";
import type { Contract, Contracts, Endpoint } from "./schemas";

type Route<E extends Endpoint> = (typeof routes)[E];
type RequestBody<E extends Endpoint> =
  Route<E>["request"] extends Contract ? Contracts[Route<E>["request"]]
    : Route<E>["request"] extends null ? undefined
      : Contracts["ProfileTextInput"] | FormData;
type Slots<S extends string> = S extends `${string}{${infer Slot}}${infer Rest}` ? Slot | Slots<Rest> : never;
type RequestOptions<E extends Endpoint> = {
  signal?: AbortSignal;
} & ([Slots<E>] extends [never] ? { params?: never } : { params: Record<Slots<E>, string> })
  & (Route<E>["request"] extends null ? { body?: never } : { body: RequestBody<E> })
  & (Route<E>["idempotent"] extends true ? { key: string } : { key?: never })
  & (E extends "GET /searches/{run_id}/trace" | "GET /search-tasks/{task_id}/events"
    ? { query?: { after_seq?: number; limit?: number } } : { query?: never });

export function delay(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return; }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    function stop() {
      clearTimeout(timer);
      reject(signal?.reason);
    }
    signal?.addEventListener("abort", stop, { once: true });
  });
}

const applicationFailure = (status: number, code: Code, requestId = "unavailable") =>
  new ApiError(status, safeError(code, requestId));

type SessionObserver = (scope: string | undefined) => void;
const scopePattern = /^[a-f0-9]{64}$/;

export function createApiClient(transport: typeof fetch = (...args) => fetch(...args)) {
  let scope: string | undefined;
  let generation = 0;
  const observers = new Set<SessionObserver>();
  let channel: BroadcastChannel | undefined;
  const updateScope = (next: string | undefined, broadcast = false) => {
    if (scope === next) return;
    scope = next;
    generation++;
    if (broadcast) channel?.postMessage(next ?? null);
    for (const observe of observers) observe(scope);
  };
  function listenForSessionChanges() {
    if (!channel && typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("careermatch:session");
      channel.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
        if (scope && data !== scope) updateScope(undefined);
      });
    }
  }

  async function call<E extends Endpoint>(endpoint: E, options: RequestOptions<E>): Promise<Contracts[Route<E>["browserResponse"]]> {
    listenForSessionChanges();
    const route = routes[endpoint];
    const [method, template] = endpoint.split(" ") as [string, string];
    const params = options.params as Record<string, string> | undefined;
    const path = template.replace(/\{(\w+)\}/g, (_, name: string) => {
      const param = params?.[name];
      if (!param || !identifier.test(param)) throw applicationFailure(422, "invalid_request");
      return param;
    });
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) query.set(key, String(value));
    }
    const url = `/api/cm${path}${query.size ? `?${query}` : ""}`;
    const headers = new Headers({ accept: "application/json" });
    let body: FormData | string | undefined;
    if (options.body instanceof FormData) {
      // Copy the fields once so caller edits cannot change a same-key retry.
      const form = new FormData();
      options.body.forEach((value, name) => form.append(name, value));
      body = form;
    } else if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.body);
    }
    if (route.idempotent) {
      if (!options.key || !operationKey.test(options.key)) throw applicationFailure(422, "invalid_request");
      headers.set("idempotency-key", options.key);
    }
    if (scope && route.authority === "session") headers.set("x-cm-session-scope", scope);
    const started = generation;
    const isPrivate = route.authority === "session" || route.authority === "gateway";
    const sessionProbe = endpoint === "GET /session" || endpoint === "POST /sessions";
    if (route.authority === "session" && !sessionProbe && !scope) {
      throw applicationFailure(401, "session_required");
    }
    const maxAttempts = method === "GET" ? 3 : route.idempotent && endpoint !== "POST /profiles" ? 2 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (isPrivate && started !== generation) throw applicationFailure(401, "session_required");
      const timeout = AbortSignal.timeout(endpoint === "POST /profiles" ? 60_000 : 15_000);
      const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
      let reply: Response;
      let payload: unknown;
      try {
        reply = await transport(url, {
          method, headers, ...(body !== undefined ? { body } : {}),
          signal, credentials: "same-origin", cache: "no-store", redirect: "error",
        });
        if (reply.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() === "application/json") {
          const bytes = await readBytes(reply.body, 16 * 1024 * 1024, signal);
          try { payload = jsonBytes(bytes); } catch { payload = undefined; }
        } else void reply.body?.cancel().catch(() => undefined);
      } catch {
        if (options.signal?.aborted) throw options.signal.reason;
        if (attempt + 1 < maxAttempts && (method === "GET" || !timeout.aborted)) {
          await delay(150 * 2 ** attempt + Math.random() * 100, options.signal);
          continue;
        }
        if (timeout.aborted) throw applicationFailure(504, "deadline_exceeded");
        throw applicationFailure(502, "internal_error");
      }

      if (options.signal?.aborted) throw options.signal.reason;
      if (isPrivate && started !== generation) throw applicationFailure(401, "session_required");
      const requestId = reply.headers.get("x-request-id");
      const id = safeId(requestId) ? requestId : "unavailable";
      const returnedScope = reply.headers.get("x-cm-session-scope");
      const validatedScope = returnedScope && scopePattern.test(returnedScope) ? returnedScope : undefined;

      if (!reply.ok) {
        const error = normalizeError(payload, reply.status, id);
        if (route.authority === "session" && ["session_expired", "session_revoked", "session_required"].includes(error.error.code)) {
          updateScope(undefined);
        }
        if (method === "GET" && [502, 503, 504].includes(reply.status) && attempt + 1 < maxAttempts) {
          await delay(150 * 2 ** attempt + Math.random() * 100, options.signal);
          continue;
        }
        throw new ApiError(reply.status, error);
      }

      if (!(route.statuses as readonly number[]).includes(reply.status) || !isDto(route.browserResponse, payload)) {
        throw applicationFailure(502, "internal_error", id);
      }
      if (endpoint === "DELETE /session") updateScope(undefined, true);
      else if (sessionProbe) {
        if (!validatedScope) throw applicationFailure(502, "internal_error", id);
        updateScope(validatedScope, endpoint === "POST /sessions");
      } else if (route.authority === "session" && (!scope || scope !== validatedScope)) {
        updateScope(undefined);
        throw applicationFailure(401, "session_required", id);
      }
      return payload as Contracts[Route<E>["browserResponse"]];
    }
    throw applicationFailure(502, "internal_error");
  }

  return {
    call,
    sessionScope: () => scope,
    clearSession: () => updateScope(undefined),
    observeSession(observer: SessionObserver) {
      observers.add(observer);
      return () => { observers.delete(observer); };
    },
  };
}

export const api = createApiClient();
export type ApiClient = ReturnType<typeof createApiClient>;
