"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { api } from "@/lib/api/client";
import type { EvidenceSnapshot, JobSource, SearchResult } from "@/lib/api/generated/web-contract";
import { jobSource, safeSourceUrl, sameRun } from "./evidence-links";
import type { Listing, Selection } from "./evidence-links";
import { Feedback } from "./feedback";
import { Inspector } from "./inspector";
import styles from "./results.module.css";

const modes = { fresh_real: "Fresh model run", recorded_real: "Recorded model run", illustrative: "Illustrative run" };
const decisions = { accept: "Accepted", needs_review: "Needs review", reject: "Rejected", revise: "Revision needed" };

function Source({ job, source, synthetic }: { job: Listing; source: JobSource | null; synthetic: boolean }) {
  const details = "captured_at" in job ? job : source;
  const url = details && safeSourceUrl(details.source_url);
  return <div className={styles.meta}>
    {synthetic ? "Synthetic listing" : "Listing"} · {url
      ? <a href={url.href} target="_blank" rel="noopener noreferrer">{synthetic ? "Illustrative source" : "Source"} ({url.hostname})</a>
      : "Source unavailable"}
    {details ? <div>Captured <time dateTime={details.captured_at}>{new Date(details.captured_at).toUTCString()}</time></div>
      : <div>Capture time unavailable</div>}
  </div>;
}

function Notes({ title, items }: { title: string; items: string[] }) {
  return items.length > 0 && <div>
    <strong>{title}</strong>
    <ul>{items.map((text, index) => <li key={index}>{text}</li>)}</ul>
  </div>;
}

type CardProps = {
  job: Listing;
  result: SearchResult;
  source: JobSource | null;
  readOnly: boolean;
  inspect: (selection: Selection, trigger: HTMLButtonElement) => void;
};

function Card({ job, result, source, inspect, readOnly }: CardProps) {
  const checks = "failed_constraints" in job ? job.failed_constraints : job.constraint_checks;
  const titleId = "result-" + job.job_id;
  return <article aria-labelledby={titleId} className={styles.card}>
    <header>
      <span className={styles.label}>{"decision" in job ? decisions[job.decision] : "Rejected"} · {job.job_id}</span>
      <h4 id={titleId}>{job.title}</h4>
      <p>{job.company}</p>
      <Source job={job} source={source} synthetic={result.provenance.source_mode === "synthetic"} />
    </header>
    {"rejection_summary" in job ? <p>{job.rejection_summary}</p> : <>
      {job.supported_matches.map((claim, index) => <div key={index}>
        <strong>{claim.requirement}</strong>
        <p>{claim.explanation}</p>
        {claim.is_self_reported_only && <p>Self-reported only</p>}
        <Button className={styles.inspect} aria-haspopup="dialog"
          onClick={(event) => inspect({ job, claim }, event.currentTarget)}>
          Inspect evidence · {claim.requirement}
        </Button>
      </div>)}
      {!job.supported_matches.length && <p className={styles.meta}>
        {result.system_variant === "retrieval_only" ? "Retrieval only. " : ""}No supported matches were supplied.
      </p>}
      <Notes title="Gaps" items={job.gaps} />
      <Notes title="Unknowns" items={job.unknowns} />
    </>}
    {checks.filter((check) => check.result !== "pass").map((claim) => <div key={claim.field}>
      <strong>{claim.result === "fail" ? "Failed" : "Unknown"} · {claim.field.replaceAll("_", " ")}</strong>
      <p>{claim.reason}</p>
      <Button className={styles.inspect} aria-haspopup="dialog"
        onClick={(event) => inspect({ job, claim }, event.currentTarget)}>
        Inspect check · {claim.field.replaceAll("_", " ")}
      </Button>
    </div>)}
    {!readOnly && <Feedback runId={result.run_id} jobId={job.job_id} />}
  </article>;
}

type ResultsProps = { result: SearchResult; snapshot?: EvidenceSnapshot; readOnly?: boolean };

function RunResults({ result, snapshot: supplied, readOnly = false }: ResultsProps) {
  const [snapshot, setSnapshot] = useState<EvidenceSnapshot | null | undefined>(
    supplied ? (sameRun(result, supplied) ? supplied : null) : undefined);
  const [attempt, setAttempt] = useState(0);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const groups: [string, Listing[]][] = [
    ["Shortlist", result.shortlist], ["Needs review", result.needs_review_list],
    ["Similar roles rejected", result.rejected_counterfactuals],
  ];
  const hasJobs = groups.some(([, jobs]) => jobs.length > 0);
  useEffect(() => {
    if (!hasJobs || supplied || readOnly) return;
    const controller = new AbortController();
    const { signal } = controller;
    api.call("GET /searches/{run_id}/evidence", { params: { run_id: result.run_id }, signal })
      .then((value) => { if (!signal.aborted) setSnapshot(sameRun(result, value) ? value : null); })
      .catch(() => { if (!signal.aborted) setSnapshot(null); });
    return () => controller.abort();
  }, [result, hasJobs, attempt, supplied, readOnly]);

  function inspect(next: Selection, button: HTMLButtonElement) {
    trigger.current = button;
    setSelection(next);
    setOpen(true);
  }
  const evidenceStatus = snapshot === undefined && readOnly ? <p>Source unavailable.</p>
    : snapshot === undefined ? <p role="status">Loading saved evidence…</p>
    : snapshot === null ? <div>
      <p role="status">Source unavailable. The saved evidence could not be verified.</p>
      {!readOnly && <Button onClick={() => { setSnapshot(undefined); setAttempt((value) => value + 1); }}>Retry evidence</Button>}
    </div> : null;
  return <div className={styles.results}>
    <div className={styles.summary}>
      <strong>{modes[result.provenance.execution_mode]} · {result.system_variant.replaceAll("_", " ")}</strong>
      <p className={styles.meta}>Run {result.run_id} · Profile v{result.profile_version} · Preferences v{result.preference_version}</p>
      <p>{result.provenance.source_mode === "synthetic" ? "Synthetic listings are fictional. " : ""}
        Capture times reflect saved listings. Current availability is unverified.</p>
      {result.status === "failed" && <p role="status">Search failed. Review your inputs and try again.</p>}
      {result.status === "partial" && <p role="status">Partial results. Some listings or checks may be missing.</p>}
      {result.status === "completed" && <p>{hasJobs ? "Search completed." : "No eligible matches. Refine your search or requirements and try again."}</p>}
      {result.usage_complete && result.total_tokens !== null && result.estimated_cost_usd !== null
        ? <p className={styles.meta}>{result.total_tokens} tokens · Estimated cost ${result.estimated_cost_usd} USD</p>
        : <p className={styles.meta}>Usage incomplete. Token and cost totals unavailable.</p>}
    </div>
    {hasJobs && <>
      {evidenceStatus}
      {groups.map(([title, jobs]) => <section key={title}>
        <h3>{title} <span className={styles.count}>{jobs.length}</span></h3>
        {jobs.map((job) => <Card key={job.job_id} job={job} result={result}
          source={snapshot ? jobSource(snapshot, job) : null} inspect={inspect} readOnly={readOnly} />)}
      </section>)}
      {!readOnly && <p className={styles.meta}>Feedback is stored separately and does not change this ranking.</p>}
    </>}
    {selection && <Sheet title="Run evidence" open={open} onOpenChange={setOpen} returnFocusRef={trigger}>
      {snapshot ? <Inspector snapshot={snapshot} selection={selection} /> : evidenceStatus}
    </Sheet>}
  </div>;
}

export function Results(props: ResultsProps) {
  return <RunResults key={props.result.run_id} {...props} />;
}
