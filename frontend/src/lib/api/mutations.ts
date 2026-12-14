import { api } from "./client";
import type { ApiClient } from "./client";

export const newOperationKey = () => crypto.randomUUID();

export function createMutations(client: ApiClient = api) {
  let creating: ReturnType<typeof create> | undefined;
  function create() { return client.call("POST /sessions", {}); }
  function serialize<T>(operation: () => Promise<T>): Promise<T> {
    if (typeof navigator !== "undefined" && navigator.locks) {
      return navigator.locks.request("careermatch:session", operation);
    }
    return operation();
  }
  return {
    startSession() {
      // Serialize explicit starts across tabs when Web Locks is available.
      // The gateway reuses the current cookie when the next tab gets its turn.
      creating ??= serialize(create).finally(() => { creating = undefined; });
      return creating;
    },
    deleteSession(key: string) { return serialize(() => client.call("DELETE /session", { key })); },
  };
}

export const mutations = createMutations();
