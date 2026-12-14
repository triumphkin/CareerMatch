"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { ProgressEvent, SearchResult } from "@/lib/api/generated/web-contract";
import { api } from "@/lib/api/client";
import type { Snapshot } from "./controller";

const stages = {
  queued: [
    "PostgreSQL queue",
    "The worker picks up the saved request with the exact profile and preferences selected for this search.",
  ],
  discovery: [
    "Discovery",
    "The search plan translates the role you asked for into terms that can find related jobs with different titles.",
  ],
  retrieval: [
    "Retrieval",
    "PostgreSQL and pgvector find related listings. Python checks hard requirements and keeps unknowns separate from failures.",
  ],
  hydration: [
    "Evidence lookup",
    "The worker gathers the saved job excerpts and profile evidence. Each piece has a reference that can be checked later.",
  ],
  matching: [
    "Matching",
    "The matcher compares the candidate pool in a batch, linking each supported claim to profile evidence and job excerpts.",
  ],
  verification: [
    "Verification",
    "The verifier audits claims against the evidence. It can request a bounded correction when the evidence and explanation disagree.",
  ],
  finalizing: [
    "Saving results",
    "The server saves the decisions and evidence for this run so a later profile edit cannot rewrite the original shortlist.",
  ],
} as const;

export function TechnicalPane({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="cm-technical" aria-label="Technical explanation">
      <button
        className="cm-disclose"
        aria-expanded={open}
        aria-controls="cm-explanation"
        onClick={() => setOpen(!open)}
      >
        Behind the scenes <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div id="cm-explanation" data-expanded={open}>
        <div className="cm-console-title">
          <span aria-hidden="true">⌘</span> Behind the scenes
        </div>
        {children}
      </div>
    </aside>
  );
}

export function Events({ events }: { events: ProgressEvent[] }) {
  const last = events.at(-1);
  if (!last) return <p>Waiting for the first saved worker event.</p>;
  return (
    <>
      <div key={last.seq} className="cm-change">
        <small>
          Event {last.seq}　 /　 {last.kind.replaceAll("_", " ")}
        </small>
        <h2>{stages[last.stage][0]}</h2>
        <p>
          {last.kind === "correction_requested"
            ? "Verification sent this batch back for another matching pass."
            : stages[last.stage][1]}
        </p>
      </div>
      <ol className="cm-events">
        {events.map(({ seq, stage, kind, duration_ms, attempt, summary }) => (
          <li key={seq}>
            <strong>{stages[stage][0]}</strong> · {kind.replaceAll("_", " ")}
            {attempt > 0 && <b> · Correction {attempt}</b>}
            <small>
              {duration_ms != null && kind === "stage_completed" && duration_ms + " ms　"}
              {summary.candidate_count != null && summary.candidate_count + " candidates　"}
              {summary.model_calls != null && summary.model_calls + " model calls"}
            </small>
          </li>
        ))}
      </ol>
    </>
  );
}

// After reload there may be a selected run but no active task to poll.
function SavedEvents({ result }: { result: SearchResult }) {
  const [open, setOpen] = useState(false);
  const [events, setEvents] = useState<ProgressEvent[] | null>();
  const { run_id, task_id } = result;
  useEffect(() => {
    if (!open || events !== undefined) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      const trace = await api.call("GET /searches/{run_id}/trace", { params: { run_id }, signal });
      if (trace.run_id !== run_id || trace.task_id !== task_id) throw new Error("Trace mismatch");
      const saved = [...trace.page.events];
      let page = trace.page;
      while (page.has_more && !signal.aborted) {
        const after_seq = page.next_after_seq;
        page = await api.call("GET /search-tasks/{task_id}/events", {
          params: { task_id },
          query: { after_seq },
          signal,
        });
        if (
          page.task_id !== task_id ||
          page.after_seq !== after_seq ||
          page.next_after_seq <= after_seq ||
          page.events.some((event) => event.run_id !== run_id)
        )
          throw new Error("Event mismatch");
        saved.push(...page.events);
      }
      if (!signal.aborted) setEvents(saved);
    }
    void read().catch(() => {
      if (!signal.aborted) setEvents(null);
    });
    return () => controller.abort();
  }, [open, events, run_id, task_id]);
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Inspect saved worker events</summary>
      {events === undefined ? (
        <p role="status">Loading saved events…</p>
      ) : events === null ? (
        <>
          <p>Saved events are unavailable.</p>
          <button onClick={() => setEvents(undefined)}>Retry events</button>
        </>
      ) : events.length ? (
        <Events events={events} />
      ) : (
        <p>No events were saved for this run.</p>
      )}
    </details>
  );
}

export function Outcome({ result }: { result: SearchResult }) {
  return (
    <div className="cm-change">
      <small>Saved run　 /　 {result.system_variant.replaceAll("_", " ")}</small>
      <h2>What made the cut?</h2>
      <dl className="cm-counts">
        <div>
          <dt>Shortlist</dt>
          <dd>{result.shortlist.length}</dd>
        </div>
        <div>
          <dt>Review</dt>
          <dd>{result.needs_review_list.length}</dd>
        </div>
        <div>
          <dt>Rejected examples</dt>
          <dd>{result.rejected_counterfactuals.length}</dd>
        </div>
      </dl>
      {result.shortlist.length + result.needs_review_list.length + result.rejected_counterfactuals.length > 0 ? (
        <p>
          Open an evidence link to compare the job requirement with the saved profile. A missing fact stays an open
          question.
        </p>
      ) : (
        <p>This run returned no listings to inspect. Try a broader role or review the requirements.</p>
      )}
      <small>
        Profile v{result.profile_version}　 /　 Preferences v{result.preference_version}
      </small>
    </div>
  );
}

export type View = "profile" | "review" | "preferences" | "search" | "progress" | "results";

export function Explanation({ state, view }: { state: Snapshot; view: View }) {
  const { profile, task, inspected, preferences, capabilities, input, review } = state;
  const sample = input.mode === "sample";
  const variant = state.variant;
  const selection = profile?.evidence.filter((item) => review.confirmedEvidenceIds.includes(item.evidence_id)) ?? [];
  const hard = preferences?.hard;
  return (
    <TechnicalPane>
      <div className="cm-change" key={view + (view === "profile" ? input.mode : "")}>
        {view === "profile" && (
          <>
            <small>01　 /　 {sample ? "Sample profile" : "Résumé extraction"}</small>
            <h2>{sample ? "Start with a known example." : "From résumé to evidence."}</h2>
            <p>
              {sample
                ? "FastAPI copies a fictional student profile into your session. You can inspect the original lines without sending a résumé to Gemini."
                : "The server extracts your résumé into a draft. Gemini may process text or page images. You choose which claims stay before the search."}
            </p>
            <div className="cm-path">
              <span>{sample ? "Sample" : input.mode === "pdf" ? "PDF" : "Text"}</span> → <span>FastAPI</span> →{" "}
              <span>Draft</span>
            </div>
            <small>Service readiness</small>
            <dl className="cm-services">
              {(
                [
                  ["Sample profile", capabilities?.sample],
                  ["Résumé extraction", capabilities?.fresh_extraction],
                  ["Search worker", capabilities?.fresh_execution],
                ] as const
              ).map(([label, service]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {service
                      ? service.available
                        ? "Available"
                        : "Unavailable"
                      : state.discovering
                        ? "Checking…"
                        : "Unknown"}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {view === "review" && profile && (
          <>
            <small>02　 /　 Evidence review</small>
            <h2>What counts as proof?</h2>
            <p>
              Each skill points back to a source. Removing a check excludes that item when you confirm. New statements
              stay labelled as self-reported.
            </p>
            <dl className="cm-counts">
              <div>
                <dt>Selected</dt>
                <dd>{selection.length}</dd>
              </div>
              <div>
                <dt>Excluded</dt>
                <dd>{profile.evidence.length - selection.length}</dd>
              </div>
              <div>
                <dt>Added</dt>
                <dd>{review.selfReportedSkills.length}</dd>
              </div>
            </dl>
            {selection[0] && (
              <blockquote>
                <small>
                  {selection[0].skill} · {selection[0].source_type.replaceAll("_", " ")}
                </small>
                “{selection[0].source_excerpt}”
              </blockquote>
            )}
          </>
        )}
        {view === "preferences" && hard && (
          <>
            <small>02　 /　 Requirements</small>
            <h2>Rules before ranking.</h2>
            <p>
              Python checks each hard requirement. A failed check can rule a job out. If the posting is silent, the
              check stays unknown.
            </p>
            <dl className="cm-services">
              <div>
                <dt>Work modes</dt>
                <dd>{hard.allowed_work_modes.join(", ") || "None"}</dd>
              </div>
              <div>
                <dt>Remote from India</dt>
                <dd>{hard.require_india_remote_if_remote ? "Required if remote" : "Optional"}</dd>
              </div>
              <div>
                <dt>Experience limit</dt>
                <dd>{Number.isFinite(hard.max_required_yoe) ? hard.max_required_yoe + " years" : "Check entry"}</dd>
              </div>
            </dl>
            <p>
              Preferred skills and roles guide the search without excluding other jobs. Each saved edit gets a version.
            </p>
          </>
        )}
        {view === "search" && (
          <>
            <small>03　 /　 {variant.replaceAll("_", " ")}</small>
            <h2>How the search will run.</h2>
            <p>
              PostgreSQL stores this request with profile v{profile?.profile_version} and preference v
              {profile?.preferences?.version}. The worker uses those versions even if you edit them later.
            </p>
            <div className="cm-path">
              <span>Query</span> → <span>pgvector</span> → <span>Eligibility</span>
            </div>
            <p>
              {variant === "multi_agent"
                ? "LangGraph coordinates discovery, matching and verification. Gemini compares jobs in batches. Verification can send a batch back for correction."
                : variant === "single_agent"
                  ? "One agent explains the retrieved candidates. The same Python checks apply without a separate verification agent."
                  : "Retrieval ranks candidates with the same eligibility checks. This mode skips model-written match explanations."}
            </p>
          </>
        )}
        {view === "progress" &&
          task &&
          (state.events.length || task.poll_after_ms !== null ? (
            <Events events={state.events} />
          ) : (
            <p>Task {task.status.replaceAll("_", " ")}. No worker events were returned.</p>
          ))}
        {view === "results" && inspected && (
          <>
            <Outcome result={inspected} />
            {task?.run_id === inspected.run_id && task.task_id === inspected.task_id && state.events.length > 0 ? (
              <details>
                <summary>Inspect worker events</summary>
                <Events events={state.events} />
              </details>
            ) : (
              <SavedEvents key={inspected.run_id} result={inspected} />
            )}
          </>
        )}
      </div>
    </TechnicalPane>
  );
}
