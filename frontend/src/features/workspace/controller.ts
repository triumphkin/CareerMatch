import { api, delay } from "@/lib/api/client";
import type { ApiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { createMutations } from "@/lib/api/mutations";
import type { Capabilities, DeletionStatus, ExtractionPreview, SearchTaskInput, ProfileView } from "@/lib/api/generated/web-contract";
import { isDto } from "@/lib/api/schemas";
import { emptyWorkspace, workspaceReducer } from "./state";
import type { WorkspaceAction } from "./state";
import type { DraftInput, ReviewSelection, ProfileInputValue } from "@/features/profile/profile";
import type { PreferenceDraft } from "@/features/preferences/editor";

export type Snapshot = typeof emptyWorkspace & {
  capabilities: Capabilities | null;
  discovering: boolean;
  preview: ExtractionPreview | null;
  error: string;
  disconnected: boolean;
  deletion: "idle" | "pending" | "deleted" | "status_unavailable";
  busy: boolean;
  dirty: boolean;
  input: ProfileInputValue;
  preferences: PreferenceDraft | null;
  review: ReviewSelection;
  query: string;
  variant: SearchTaskInput["system_variant"];
};
const initial: Snapshot = { ...emptyWorkspace, capabilities: null, discovering: true, preview: null, error: "", disconnected: false,
  deletion: "idle", busy: false, dirty: false, input: { mode: "sample", name: "", text: "", file: null },
  preferences: null, review: { confirmedEvidenceIds: [], selfReportedSkills: [] }, query: "", variant: "multi_agent" };

export const personalDefaults: PreferenceDraft = {
  hard: { allowed_work_modes: ["remote"], allowed_cities: [], require_india_remote_if_remote: true,
    require_student_eligible: false, exclude_completed_degree_required: false, max_required_yoe: 0, excluded_keywords: [] },
  soft: { target_roles: [], preferred_skills: [], prefer_startup: false },
};

export function createWorkspace(client: ApiClient = api) {
  let state: Snapshot = structuredClone(initial);
  const listeners = new Set<() => void>();
  const mutations = createMutations(client);
  let initialized = false;
  let lifetime = new AbortController();
  let pending: { signature: string; key: string } | null = null;
  let polling: string | null = null;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let deletionKey: string | null = null;
  let followResult = true;
  function set(patch: Partial<Snapshot>) { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); }
  function dispatch(action: WorkspaceAction) { set(workspaceReducer(state, action)); }
  function clear(expired = false) {
    lifetime.abort(); lifetime = new AbortController(); polling = null; pending = null;
    clearTimeout(expiry);
    const capabilities = state.capabilities;
    state = { ...structuredClone(initial), capabilities, discovering: false, generation: state.generation + 1, stage: expired ? "expired" : "start" };
    listeners.forEach((fn) => fn());
  }
  const unobserve = client.observeSession((scope) => { if (!scope && state.session) clear(true); });
  function current(generation: number) { return state.generation === generation; }
  function installSession(session: NonNullable<Snapshot["session"]>) {
    dispatch({ type: "session", session });
    clearTimeout(expiry);
    const remaining = Date.parse(session.expires_at) - Date.now();
    expiry = setTimeout(() => {
      if (Date.now() < Date.parse(session.expires_at)) installSession(session);
      else { clear(true); client.clearSession(); }
    }, Math.max(0, Math.min(remaining, 2_147_483_647)));
  }
  function installProfile(profile: ProfileView) {
    dispatch({ type: "profile", profile });
    set({ preview: null, preferences: profile.preferences
      ? { hard: profile.preferences.hard_constraints, soft: profile.preferences.soft_preferences }
      : structuredClone(personalDefaults), dirty: false,
    review: { confirmedEvidenceIds: profile.evidence.map((item) => item.evidence_id), selfReportedSkills: [] } });
  }
  function fail(error: unknown) {
    if (error instanceof ApiError && ["session_expired", "session_revoked", "session_required"].includes(error.code)) {
      clear(true); client.clearSession(); return;
    }
    set({ error: error instanceof ApiError ? error.message : "The request could not be completed. Your inputs are retained." });
    if (state.stage === "confirming" || state.stage === "submitting") dispatch({ type: "stage", stage: "recoverable_error" });
  }
  async function guarded<T>(signature: string, operation: (key: string) => Promise<T>): Promise<T> {
    if (state.busy) throw new Error("An operation is pending");
    if (pending && pending.signature !== signature) throw new Error("Resolve the previous operation before changing its input");
    pending ??= { signature, key: crypto.randomUUID() };
    const generation = state.generation;
    set({ busy: true, error: "" });
    try {
      const result = await operation(pending.key);
      if (!current(generation)) throw new Error("Session changed");
      pending = null;
      return result;
    } catch (error) {
      if (current(generation)) {
        // Known admission rejections allow explicit new input. Ambiguous
        // transport outcomes retain the exact operation identity.
        if (error instanceof ApiError && error.status < 500 && !["operation_pending", "extraction_indeterminate"].includes(error.code)) pending = null;
        fail(error);
      }
      throw error;
    } finally { if (current(generation)) set({ busy: false }); }
  }
  async function preview(profile: ProfileView) {
    const generation = state.generation;
    try {
      const value = await client.call("GET /profiles/{profile_id}/extraction", { params: { profile_id: profile.profile_id } });
      if (current(generation) && state.profile?.profile_id === profile.profile_id) set({ preview: value });
    } catch (error) { if (current(generation)) fail(error); }
  }
  async function follow(taskId: string) {
    if (polling === taskId) return;
    polling = taskId;
    const generation = state.generation;
    const signal = lifetime.signal;
    let cursor = 0;
    let failures = 0;
    try {
      while (!signal.aborted && current(generation) && polling === taskId) {
        try {
          const task = state.task?.task_id === taskId && state.task.poll_after_ms === null
            ? state.task : await client.call("GET /search-tasks/{task_id}", { params: { task_id: taskId }, signal });
          if (!current(generation)) return;
          dispatch({ type: "task", task });
          let more = true;
          while (more) {
            const page = await client.call("GET /search-tasks/{task_id}/events", { params: { task_id: taskId }, query: { after_seq: cursor }, signal });
            if (!current(generation)) return;
            dispatch({ type: "events", taskId, events: page.events });
            cursor = page.next_after_seq; more = page.has_more;
          }
          failures = 0; set({ disconnected: false });
          if (task.poll_after_ms === null) {
            if (["completed", "partial"].includes(task.status)) {
              const result = await client.call("GET /searches/{run_id}", { params: { run_id: task.run_id }, signal });
              if (current(generation) && (followResult || !state.inspected || state.inspected.run_id === task.run_id)) dispatch({ type: "inspect", result });
            }
            return;
          }
          await delay(typeof document !== "undefined" && document.hidden ? 10_000 : Math.max(1000, task.poll_after_ms), signal);
        } catch (error) {
          if (signal.aborted || !current(generation)) return;
          if (error instanceof ApiError && [401, 403, 404, 410].includes(error.status)) { fail(error); return; }
          set({ disconnected: true });
          const retry = error instanceof ApiError ? error.details.retry_after_seconds : null;
          await delay(retry ? retry * 1000 : Math.min(30_000, 1000 * 2 ** Math.min(++failures, 5)), signal);
        }
      }
    } finally { if (polling === taskId) polling = null; }
  }
  async function restore() {
    if (initialized) return;
    initialized = true;
    set({ discovering: true });
    try {
      set({ capabilities: await client.call("GET /capabilities", {}) });
      try {
        const session = await client.call("GET /session", {});
        installSession(session);
        const generation = state.generation;
        if (session.active_profile_id) {
          const profile = await client.call("GET /profiles/{profile_id}", { params: { profile_id: session.active_profile_id } });
          if (!current(generation)) return;
          installProfile(profile); void preview(profile);
        }
        if (session.active_task_id) void follow(session.active_task_id);
        if (session.selected_run_id) {
          const result = await client.call("GET /searches/{run_id}", { params: { run_id: session.selected_run_id } });
          if (current(generation)) dispatch({ type: "inspect", result });
        }
      } catch (error) {
        if (!(error instanceof ApiError && [401, 410, 403].includes(error.status))) fail(error);
      }
      if (!state.session) await pollDeletion(true);
      set({ discovering: false });
    } catch (error) { initialized = false; set({ discovering: false }); if (error instanceof ApiError && error.code === "execution_disabled" && !state.session) set({ error: "" }); else fail(error); }
  }
  async function pollDeletion(optional = false) {
    const generation = state.generation;
    try {
      let result: DeletionStatus;
      do {
        result = await client.call("GET /session/deletion", {});
        if (!current(generation)) return;
        set({ deletion: result.status });
        if (result.status === "pending") await delay(result.poll_after_ms ?? 1000, lifetime.signal);
      } while (result.status === "pending");
    } catch { if (current(generation) && !optional) set({ deletion: "status_unavailable" }); }
  }
  return {
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    getSnapshot: () => state,
    dispose() { lifetime.abort(); clearTimeout(expiry); unobserve(); },
    restore,
    edit(patch: Pick<Snapshot, "input"> | Pick<Snapshot, "review"> | Pick<Snapshot, "query"> | Pick<Snapshot, "variant">) {
      set(patch);
      if ("input" in patch && patch.input.key == null && state.stage === "uploading") {
        dispatch({ type: "stage", stage: state.profile?.is_confirmed ? "ready" : state.profile ? "reviewing" : "start" });
      }
    },
    editPreferences(value: PreferenceDraft) { set({ preferences: value, dirty: true }); },
    async start() {
      try { installSession(await mutations.startSession()); set({ error: "" }); }
      catch (error) { fail(error); }
    },
    async createDraft(input: DraftInput) {
      const generation = state.generation;
      dispatch({ type: "stage", stage: "uploading" });
      try {
        let profile: ProfileView;
        const request = async () => {
          if (input.mode === "sample") return client.call("POST /profiles/sample", { key: input.key, body: { sample_id: "demo_student_v1" } });
          if (input.mode === "text") return client.call("POST /profiles", { key: input.key, body: { name: input.name, raw_text: input.text } });
          const body = new FormData(); body.set("name", input.name); body.set("file", input.file);
          return client.call("POST /profiles", { key: input.key, body });
        };
        try { profile = await request(); }
        catch (error) {
          if (!(error instanceof ApiError) || error.code !== "operation_pending" || !error.details.operation_id) throw error;
          const id = error.details.operation_id;
          while (true) {
            const operation = await client.call("GET /profile-operations/{operation_id}", { params: { operation_id: id }, signal: lifetime.signal });
            if (operation.status === "succeeded" && operation.profile_id) {
              profile = await client.call("GET /profiles/{profile_id}", { params: { profile_id: operation.profile_id } }); break;
            }
            if (operation.status !== "pending") throw new ApiError(409, { error: operation.error!, request_id: "unavailable", operation_id: id });
            await delay(operation.poll_after_ms ?? 1000, lifetime.signal);
          }
        }
        if (!current(generation) || state.input.key !== input.key) throw new Error("Input or session changed");
        pending = null;
        set({ input: { ...state.input, key: null }, error: "" });
        installProfile(profile); void preview(profile);
        return profile;
      } catch (error) { if (current(generation) && state.input.key === input.key) { fail(error); dispatch({ type: "stage", stage: "recoverable_error" }); } throw error; }
    },
    acceptDraft(profile: ProfileView) {
      if (state.profile?.profile_id === profile.profile_id && state.profile.profile_version === profile.profile_version) return;
      pending = null; installProfile(profile); void preview(profile);
    },
    async confirm(draft: PreferenceDraft) {
      const profile = state.profile;
      if (!profile) throw new Error("Missing profile");
      const body = { hard_constraints: draft.hard, soft_preferences: draft.soft,
        confirmed_evidence_ids: state.review.confirmedEvidenceIds, self_reported_skills: state.review.selfReportedSkills };
      if (!isDto("ConfirmInput", body)) throw new Error("Review the confirmation");
      dispatch({ type: "stage", stage: "confirming" });
      const result = await guarded(JSON.stringify(["confirm", profile.profile_id, body]), (key) =>
        client.call("POST /profiles/{profile_id}/confirm", { params: { profile_id: profile.profile_id }, key, body }));
      installProfile(result); void preview(result);
    },
    async save(draft: PreferenceDraft, expected: number, reason: string) {
      const profile = state.profile;
      if (!profile) throw new Error("Missing profile");
      const body = { expected_version: expected, reason, hard_constraints: draft.hard, soft_preferences: draft.soft };
      if (!isDto("PreferencePatch", body)) throw new Error("Review the changes");
      const result = await guarded(JSON.stringify(["save", profile.profile_id, body]), (key) =>
        client.call("PATCH /profiles/{profile_id}/preferences", { params: { profile_id: profile.profile_id }, key, body }));
      dispatch({ type: "profile", profile: { ...profile, preferences: result } }); set({ dirty: false, preferences: { hard: result.hard_constraints, soft: result.soft_preferences } });
      return result;
    },
    async refresh() {
      if (!state.profile) throw new Error("Missing profile");
      const profile = await client.call("GET /profiles/{profile_id}", { params: { profile_id: state.profile.profile_id } });
      if (!profile.preferences) throw new Error("Missing preferences");
      return profile.preferences;
    },
    async search() {
      const { profile, capabilities } = state;
      if (!profile?.preferences || state.dirty || !capabilities?.fresh_execution.available
        || !capabilities.sources.some((source) => source.source_mode === "synthetic" && source.available)
        || (state.task && state.task.poll_after_ms !== null)) return;
      const body: SearchTaskInput = { profile_id: profile.profile_id, expected_profile_version: profile.profile_version,
        expected_preference_version: profile.preferences.version, user_query: state.query, system_variant: state.variant, source_mode: "synthetic" };
      try {
        dispatch({ type: "stage", stage: "submitting" });
        const task = await guarded(JSON.stringify(["search", body]), (key) => client.call("POST /search-tasks", { key, body }));
        followResult = true; dispatch({ type: "task", task }); void follow(task.task_id);
      } catch { /* guarded already exposes the safe error */ }
    },
    keepInspection() { followResult = false; },
    async followActive() {
      followResult = true;
      const task = state.task;
      const generation = state.generation;
      if (!task || task.poll_after_ms !== null) return;
      try {
        const result = await client.call("GET /searches/{run_id}", { params: { run_id: task.run_id } });
        if (current(generation)) dispatch({ type: "inspect", result });
      } catch (error) { if (current(generation)) fail(error); }
    },
    async cancel() {
      if (!state.task || state.task.poll_after_ms === null) return;
      const taskId = state.task.task_id;
      try {
        const task = await guarded("cancel:" + taskId, (key) => client.call("POST /search-tasks/{task_id}/cancel", { params: { task_id: taskId }, key }));
        dispatch({ type: "task", task });
      } catch { /* retain last committed state */ }
    },
    async deleteSession() {
      deletionKey ??= crypto.randomUUID();
      clear(); set({ deletion: "pending" });
      try { const result = await mutations.deleteSession(deletionKey); set({ deletion: result.status }); if (result.status === "pending") void pollDeletion(); }
      catch { set({ deletion: "status_unavailable" }); }
    },
    retryDeletion: () => pollDeletion(),
    reconnect() { if (state.task) void follow(state.task.task_id); else { initialized = false; void restore(); } },
  };
}
export const workspace = createWorkspace();
