import { describe, expect, it } from "vitest";
import event from "../../../tests/fixtures/web/event.json";
import task from "../../../tests/fixtures/web/queued_task.json";
import type { ProgressEvent, SearchTask } from "@/lib/api/generated/web-contract";
import { emptyWorkspace, mergeEvents, workspaceReducer } from "@/features/workspace/state";

describe("workspace state", () => {
  it("orders and deduplicates committed events for the selected task", () => {
    const first = event.payload as ProgressEvent;
    const second = { ...first, seq: first.seq + 1 };
    expect(mergeEvents(first.task_id, [second], [first, second, { ...first, task_id: "other" }])).toEqual([first, second]);
  });
  it("ignores events from a replaced task and clears on reset", () => {
    const selected = task.payload as SearchTask;
    const state = workspaceReducer(emptyWorkspace, { type: "task", task: selected });
    expect(workspaceReducer(state, { type: "events", taskId: "old", events: [] })).toBe(state);
    expect(workspaceReducer(state, { type: "reset" })).toEqual({ ...emptyWorkspace, generation: 1 });
  });
});

it("keeps a terminal task terminal when a stale status arrives", () => {
  const queued = task.payload as SearchTask;
  const terminal: SearchTask = { ...queued, status: "cancelled", legacy_status: "failed",
    cancellation_requested: true, active_stage: null, poll_after_ms: null, finished_at: queued.created_at };
  const state = workspaceReducer(emptyWorkspace, { type: "task", task: terminal });
  expect(workspaceReducer(state, { type: "task", task: queued })).toBe(state);
});
