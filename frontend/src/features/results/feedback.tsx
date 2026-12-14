import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { newOperationKey } from "@/lib/api/mutations";
import type { Relevance } from "@/lib/api/generated/web-contract";
import styles from "./results.module.css";

type Vote = { key: string; relevance: Relevance; status: "saving" | "saved" | "unconfirmed" };
const labels = { relevant: "Relevant", not_relevant: "Not relevant" };

// Keep the same operation across route changes, but never across sessions.
const votes = new Map<string, Vote>();
const listeners = new Set<() => void>();
function notify() { listeners.forEach((listener) => listener()); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
api.observeSession(() => { votes.clear(); notify(); });

export function Feedback({ runId, jobId }: { runId: string; jobId: string }) {
  const id = runId + ":" + jobId;
  const vote = useSyncExternalStore(subscribe, () => votes.get(id), () => undefined);
  async function submit(relevance: Relevance) {
    const previous = votes.get(id);
    if (previous && (previous.status !== "unconfirmed" || previous.relevance !== relevance)) return;
    const pending: Vote = { relevance, key: previous?.key ?? newOperationKey(), status: "saving" };
    votes.set(id, pending);
    notify();
    let confirmed = false;
    try {
      const receipt = await api.call("POST /feedback", {
        key: pending.key, body: { run_id: runId, job_id: jobId, relevance },
      });
      confirmed = receipt.run_id === runId && receipt.job_id === jobId && receipt.relevance === relevance;
    } catch { /* A lost response leaves storage unconfirmed. Retry with the same key. */ }
    if (votes.get(id) !== pending) return;
    votes.set(id, { ...pending, status: confirmed ? "saved" : "unconfirmed" });
    notify();
  }

  return <div className={styles.feedback} role="group" aria-label={"Relevance for " + jobId}>
    <p role="status">{!vote ? "Is this role relevant to you?"
      : vote.status === "saved" ? `Feedback saved · ${labels[vote.relevance]}`
        : vote.status === "saving" ? "Saving feedback…" : "Couldn’t confirm that feedback was saved."}</p>
    {!vote && <>
      <Button onClick={() => void submit("relevant")}>Relevant</Button>
      <Button onClick={() => void submit("not_relevant")}>Not relevant</Button>
    </>}
    {vote?.status === "unconfirmed" &&
      <Button onClick={() => void submit(vote.relevance)}>Retry feedback · {labels[vote.relevance]}</Button>}
  </div>;
}
