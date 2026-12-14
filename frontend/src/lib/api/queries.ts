import { api, delay } from "./client";
import type { ApiClient } from "./client";
import { ApiError, safeError } from "./errors";
import type { SearchTask } from "./generated/web-contract";
import { activeTask } from "./schemas";

export function createQueries(client: ApiClient = api) {
  let sessionRead: ReturnType<typeof session> | undefined;
  function session(signal?: AbortSignal) {
    return client.call("GET /session", { ...(signal ? { signal } : {}) });
  }
  const task = (id: string, signal?: AbortSignal) =>
    client.call("GET /search-tasks/{task_id}", { params: { task_id: id }, ...(signal ? { signal } : {}) });
  return {
    capabilities: () => client.call("GET /capabilities", {}),
    session(signal?: AbortSignal) {
      if (signal) return session(signal);
      sessionRead ??= session().finally(() => { sessionRead = undefined; });
      return sessionRead;
    },
    task,
    async pollTask(initial: SearchTask, signal: AbortSignal, onTask: (value: SearchTask) => void, expiresAt: string) {
      const scope = client.sessionScope();
      const expiry = Date.parse(expiresAt);
      if (!Number.isFinite(expiry) || Date.now() >= expiry) {
        throw new ApiError(410, safeError("session_expired", "unavailable"));
      }
      if (!scope) throw new ApiError(401, safeError("session_required", "unavailable"));
      if (!activeTask(initial)) return initial;
      const expired = AbortSignal.timeout(expiry - Date.now());
      const changed = new AbortController();
      const stopObserving = client.observeSession(() => changed.abort());
      const lifetime = AbortSignal.any([signal, expired, changed.signal]);
      try {
        let value = initial;
        while (activeTask(value)) {
          await whenVisible(lifetime, value.poll_after_ms ?? 500);
          value = await task(value.task_id, lifetime);
          onTask(value);
        }
        return value;
      } catch (error) {
        if (expired.aborted) {
          if (client.sessionScope() === scope) client.clearSession();
          throw new ApiError(410, safeError("session_expired", "unavailable"));
        }
        if (changed.signal.aborted) throw new ApiError(401, safeError("session_required", "unavailable"));
        throw error;
      } finally {
        stopObserving();
      }
    },
  };
}

// Later pages can subscribe to scope changes to reset component/query state.
// The transport itself holds no private DTO cache.
export const queries = createQueries();

async function whenVisible(signal: AbortSignal, ms: number) {
  await delay(ms, signal);
  if (typeof document === "undefined" || !document.hidden) return;
  await new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const release = () => {
      document.removeEventListener("visibilitychange", visible);
      signal.removeEventListener("abort", stop);
    };
    function visible() {
      if (document.hidden) return;
      release();
      resolve();
    }
    function stop() {
      release();
      reject(signal.reason);
    }
    document.addEventListener("visibilitychange", visible);
    signal.addEventListener("abort", stop, { once: true });
  });
}
