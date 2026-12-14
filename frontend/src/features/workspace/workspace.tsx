"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ProfileInput, EvidenceReview } from "@/features/profile/profile";
import { PreferenceEditor } from "@/features/preferences/editor";
import { Results } from "@/features/results/results";
import { workspace } from "./controller";
import type { Snapshot } from "./controller";
import { Explanation } from "./technical";
import type { View } from "./technical";

const example = "/demo?replay=fictional-python-intern";
const steps = ["Profile", "Review", "Search", "Results"];

function Progress({ state }: { state: Snapshot }) {
  const task = state.task;
  const active = task != null && task.poll_after_ms !== null;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  if (!task) return null;
  const seconds = (start: string, end: string | null) =>
    Math.max(0, Math.floor(((end ? Date.parse(end) : (now ?? Date.parse(start))) - Date.parse(start)) / 1000));
  return (
    <section className="cm-progress">
      <h2>Search progress</h2>
      <p role="status">
        {task.status === "cancelling"
          ? "Cancelling — waiting for the worker to stop."
          : [task.status.replaceAll("_", " "), task.active_stage].filter(Boolean).join(" · ")}
      </p>
      {task.error && <p role="alert">{task.error.message}</p>}
      <small>
        Queue {seconds(task.created_at, task.started_at ?? task.finished_at)}s
        {task.started_at && <>　 /　 Execution {seconds(task.started_at, task.finished_at)}s</>}
      </small>
      {state.disconnected && <p role="status">Connection interrupted. Reconnecting to the existing task…</p>}
      {active && (
        <button disabled={state.busy || task.cancellation_requested} onClick={() => void workspace.cancel()}>
          Cancel search
        </button>
      )}
    </section>
  );
}

function SearchForm({ state }: { state: Snapshot }) {
  const caps = state.capabilities;
  const available =
    caps?.fresh_execution.available &&
    caps.sources.some((source) => source.source_mode === "synthetic" && source.available);
  return (
    <form
      className="cm-query"
      onSubmit={(event) => {
        event.preventDefault();
        void workspace.search();
      }}
    >
      <h2>What would you like to find?</h2>
      <label>
        What roles are you looking for?
        <textarea
          rows={4}
          placeholder="Remote AI internships where I can build search tools"
          value={state.query}
          onChange={(event) => workspace.edit({ query: event.target.value })}
        />
      </label>
      {state.profile?.origin === "sample" && (
        <button
          type="button"
          className="cm-text"
          onClick={() =>
            workspace.edit({ query: "Find Python and AI internships open to students working remotely from India." })
          }
        >
          Use a sample query ↗
        </button>
      )}
      <details>
        <summary>Advanced options</summary>
        <label>
          Search variant
          <select
            value={state.variant}
            onChange={(event) => {
              const value = event.target.value;
              if (value === "multi_agent" || value === "single_agent" || value === "retrieval_only")
                workspace.edit({ variant: value });
            }}
          >
            {caps?.supported_variants.map((variant) => (
              <option key={variant} value={variant}>
                {variant.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </details>
      {!available && (
        <p>
          The search worker is unavailable. You can still explore the{" "}
          <Link href={example}>illustrative walkthrough</Link>.
        </p>
      )}
      {state.dirty && <p>Save your preference changes before searching.</p>}
      <button
        type="submit"
        disabled={
          state.busy ||
          state.dirty ||
          !state.query.trim() ||
          !available ||
          (state.task != null && state.task.poll_after_ms !== null)
        }
      >
        {state.stage === "submitting" ? "Submitting…" : "Start search"}
      </button>
    </form>
  );
}

function GuidedRun({ state }: { state: Snapshot }) {
  const { capabilities, profile, task, inspected, session, input } = state;
  const [editing, setEditing] = useState<View | null>(null);
  const [starting, setStarting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = task != null && task.poll_after_ms !== null;
  const sample = input.mode === "sample";
  const replacing = !profile || editing === "profile";
  const reviewing = profile && (!profile.is_confirmed || editing === "review" || editing === "preferences");
  const currentResult = inspected && (!profile || inspected.profile_id === profile.profile_id);
  function currentView(): View {
    if (active) return "progress";
    if (replacing && (editing || !currentResult)) return "profile";
    if (reviewing) return editing === "preferences" ? "preferences" : "review";
    if (editing === "search") return "search";
    if (currentResult) return "results";
    return task && task.profile_id === profile?.profile_id ? "progress" : "search";
  }
  const view = currentView();
  const step = { profile: 0, review: 1, preferences: 1, search: 2, progress: 2, results: 3 }[view];
  function advance(target: View | null) {
    setEditing(target);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function choose(personal: boolean) {
    workspace.edit({ input: { ...input, mode: personal ? "pdf" : "sample", key: null } });
  }
  const allowed = sample ? capabilities?.sample.available : capabilities?.fresh_extraction.available;
  return (
    <>
      <ol className="cm-steps">
        {steps.map((label, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined}>
            <span>0{i + 1}</span> {label}
          </li>
        ))}
      </ol>
      <div className="cm-workspace-panes">
        <Explanation state={state} view={view} />
        <div className="cm-controls">
          <h2 ref={heading} tabIndex={-1} className="cm-step-title">
            {["Choose a profile.", "Check the details.", "Find a role.", "Your shortlist."][step]}
          </h2>
          {state.error && capabilities && <p role="alert">{state.error}</p>}
          {state.deletion !== "idle" && (
            <section aria-live="polite">
              <h3>Session deletion</h3>
              <p>
                {state.deletion === "pending"
                  ? "Deletion pending while active work stops."
                  : state.deletion === "deleted"
                    ? "Your session data has been deleted."
                    : "Deletion status is unavailable."}
              </p>
              {state.deletion === "status_unavailable" && (
                <button onClick={() => void workspace.retryDeletion()}>Check deletion status</button>
              )}
            </section>
          )}
          {!session && state.deletion !== "pending" && (
            <>
              {state.stage === "expired" && <p>Your session expired or changed. Start again to continue.</p>}
              <div className="cm-choice" role="group" aria-label="Profile source">
                <button aria-pressed={sample} disabled={starting} onClick={() => choose(false)}>
                  Sample run
                </button>
                <button aria-pressed={!sample} disabled={starting} onClick={() => choose(true)}>
                  My résumé
                </button>
              </div>
              <div className="cm-intro" key={input.mode}>
                <small>
                  {sample ? "Fictional student　 /　 Asha Example" : "Your profile　 /　 PDF or pasted text"}
                </small>
                <h3>{sample ? "A Python project for a college club." : "Bring your latest work."}</h3>
                <p>
                  {sample
                    ? "Review Asha’s project, set your requirements and try a search. No upload needed."
                    : "Start a session to upload a PDF or paste your résumé. Review the extracted skills and add newer projects before searching."}
                </p>
              </div>
              {!capabilities || state.discovering ? (
                <>
                  <p role="status">
                    {state.discovering
                      ? "Checking available options…"
                      : "The workspace is offline. The example below works without a connection to the search service."}
                  </p>
                  {!state.discovering && (
                    <>
                      <Link href={example} className="action">
                        Explore the illustrative walkthrough
                      </Link>{" "}
                      <button className="cm-text" onClick={() => workspace.reconnect()}>
                        Reconnect
                      </button>
                    </>
                  )}
                </>
              ) : (
                <>
                  {!allowed && (
                    <p>
                      {sample
                        ? "Sample profiles are unavailable."
                        : "Résumé processing is unavailable. Try the sample profile."}
                    </p>
                  )}
                  {allowed && !capabilities.fresh_execution.available && (
                    <p>Only profile review is available while the search worker is offline.</p>
                  )}
                  <button
                    className="cm-primary"
                    disabled={starting || !allowed}
                    onClick={async () => {
                      setStarting(true);
                      await workspace.start();
                      setStarting(false);
                      advance(null);
                    }}
                  >
                    {starting ? "Starting…" : "Start a session"}
                  </button>
                </>
              )}
            </>
          )}
          {session && capabilities && (
            <>
              {profile && !active && (
                <div className="cm-current">
                  <strong>{profile.name}</strong>
                  <button
                    className="cm-text"
                    disabled={state.busy || state.stage === "uploading"}
                    onClick={() => advance(replacing ? null : "profile")}
                  >
                    {replacing ? "Return to current profile" : "Change profile"}
                  </button>
                </div>
              )}
              {replacing && !active && (
                <section>
                  <ProfileInput
                    capabilities={capabilities}
                    initial={input}
                    onInputChange={(next) => workspace.edit({ input: next })}
                    createDraft={workspace.createDraft}
                    onDraft={(draft) => {
                      workspace.acceptDraft(draft);
                      advance(null);
                    }}
                  />
                  {!allowed && <p>This input is unavailable. Choose another profile source.</p>}
                </section>
              )}
              {profile && !replacing && (
                <fieldset className="cm-review" disabled={state.busy || state.stage === "uploading"}>
                  <legend className="ui-sr-only">Review and search</legend>
                  <details open={!profile.is_confirmed} onFocus={() => setEditing("review")}>
                    <summary>Evidence review</summary>
                    <EvidenceReview
                      key={profile.profile_id + String(profile.is_confirmed)}
                      draft={profile}
                      preview={state.preview}
                      readOnly={profile.is_confirmed}
                      {...(!profile.is_confirmed && { initialSelection: state.review })}
                      onChange={(review) => workspace.edit({ review })}
                    />
                  </details>
                  <details open={!profile.is_confirmed} onFocus={() => setEditing("preferences")}>
                    <summary>Requirements and preferences</summary>
                    {state.preferences && (
                      <PreferenceEditor
                        key={profile.profile_id + String(profile.is_confirmed)}
                        capabilities={capabilities}
                        initial={state.preferences}
                        origin={profile.origin}
                        saved={profile.preferences}
                        activeVersion={active ? task.preference_version : null}
                        onDraftChange={workspace.editPreferences}
                        onConfirm={async (draft) => {
                          await workspace.confirm(draft);
                          advance("search");
                        }}
                        onSave={async (...args) => {
                          const saved = await workspace.save(...args);
                          advance("search");
                          return saved;
                        }}
                        refresh={workspace.refresh}
                      />
                    )}
                  </details>
                  {profile.is_confirmed && (
                    <div onFocus={() => setEditing("search")} onSubmit={() => setEditing(null)}>
                      <SearchForm state={state} />
                    </div>
                  )}
                </fieldset>
              )}
              {task && (!profile || task.profile_id === profile.profile_id) && <Progress state={state} />}
              {inspected && (!profile || !replacing) && (
                <section
                  onFocus={() => {
                    if (!replacing) setEditing(null);
                  }}
                >
                  <h2>Results</h2>
                  {profile && profile.profile_id !== inspected.profile_id && (
                    <p>These saved results belong to a previous profile.</p>
                  )}
                  {task && task.run_id !== inspected.run_id && (
                    <div>
                      <button onClick={() => workspace.keepInspection()}>Keep viewing this run</button>
                      <button onClick={() => void workspace.followActive()}>Follow latest search</button>
                    </div>
                  )}
                  <Results result={inspected} />
                </section>
              )}
            </>
          )}
          <div className="cm-tools">
            {(capabilities || state.discovering) && (
              <Link href={example} prefetch={false}>
                Explore the illustrative walkthrough
              </Link>
            )}
            <p>Follow a fictional search without uploading a résumé or calling a model.</p>
            {session && (
              <button
                className="cm-text"
                disabled={state.busy}
                onClick={() => {
                  if (window.confirm("Delete this session and its private data?")) void workspace.deleteSession();
                }}
              >
                Delete session
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function Workspace() {
  const state = useSyncExternalStore(workspace.subscribe, workspace.getSnapshot, workspace.getSnapshot);
  useEffect(() => {
    void workspace.restore();
  }, []);
  useEffect(() => {
    if (!state.dirty && !state.input.name && !state.input.text && !state.input.file) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state.dirty, state.input]);
  return (
    <div className="cm-workspace">
      <small>Try V1　 /　 Guided search</small>
      <h1>Try CareerMatch</h1>
      <p>Compare your skills and requirements with fictional jobs. Live openings are planned for V2.</p>
      <GuidedRun key={state.generation} state={state} />
    </div>
  );
}
