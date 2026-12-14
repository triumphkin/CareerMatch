import type { ProfileView, ProgressEvent, SearchResult, SearchTask, SessionView } from "@/lib/api/generated/web-contract";

export type Stage = "start" | "uploading" | "reviewing" | "confirming" | "ready" | "submitting" | "queued" | "running" | "results" | "recoverable_error" | "expired";
export type WorkspaceState = {
  stage: Stage;
  generation: number;
  session: SessionView | null;
  profile: ProfileView | null;
  task: SearchTask | null;
  inspected: SearchResult | null;
  events: ProgressEvent[];
};
export const emptyWorkspace: WorkspaceState = { stage: "start", generation: 0, session: null, profile: null, task: null, inspected: null, events: [] };
export type WorkspaceAction =
  | { type: "session"; session: SessionView }
  | { type: "profile"; profile: ProfileView }
  | { type: "task"; task: SearchTask }
  | { type: "events"; taskId: string; events: ProgressEvent[] }
  | { type: "inspect"; result: SearchResult }
  | { type: "stage"; stage: Stage }
  | { type: "reset"; expired?: boolean };

export function mergeEvents(taskId: string, existing: ProgressEvent[], incoming: ProgressEvent[]): ProgressEvent[] {
  const bySequence = new Map(existing.filter((event) => event.task_id === taskId).map((event) => [event.seq, event]));
  for (const event of incoming) {
    if (event.task_id === taskId && !bySequence.has(event.seq)) bySequence.set(event.seq, event);
  }
  return [...bySequence.values()].sort((a, b) => a.seq - b.seq);
}
export function workspaceReducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case "reset": return { ...emptyWorkspace, generation: state.generation + 1, stage: action.expired ? "expired" : "start" };
    case "stage": return { ...state, stage: action.stage };
    case "session":
      return state.session && state.session.session_id !== action.session.session_id
        ? { ...emptyWorkspace, generation: state.generation + 1, session: action.session } : { ...state, session: action.session };
    case "profile":
      if (state.profile?.profile_id === action.profile.profile_id && state.profile.profile_version > action.profile.profile_version) return state;
      return { ...state, profile: action.profile, stage: action.profile.is_confirmed ? "ready" : "reviewing" };
    case "task": {
      if (state.task?.task_id === action.task.task_id && state.task.poll_after_ms === null) return state;
      const status = action.task.status;
      const stage = status === "queued" ? "queued" : ["running", "cancelling"].includes(status) ? "running"
        : ["completed", "partial"].includes(status) ? "results" : "recoverable_error";
      return { ...state, stage, task: action.task, events: state.task?.task_id === action.task.task_id ? state.events : [] };
    }
    case "events":
      return state.task?.task_id === action.taskId
        ? { ...state, events: mergeEvents(action.taskId, state.events, action.events) } : state;
    case "inspect": return { ...state, inspected: action.result };
  }
}
