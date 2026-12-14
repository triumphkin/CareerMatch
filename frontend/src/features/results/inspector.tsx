import type { EvidenceSnapshot } from "@/lib/api/generated/web-contract";
import { resolveEvidence } from "./evidence-links";
import type { Selection } from "./evidence-links";
import styles from "./results.module.css";

function Missing({ reason }: { reason: string | undefined }) {
  return <p>Source unavailable{reason ? " · " + reason.replaceAll("_", " ") : ""}</p>;
}

export function Inspector({ selection, snapshot }: { selection: Selection; snapshot: EvidenceSnapshot }) {
  const { candidates, excerpts, metadata } = resolveEvidence(snapshot, selection);
  const { claim, job } = selection;
  return <div className={styles.inspector}>
    <p className={styles.meta}>{job.title} · {job.company} · {job.job_id}</p>
    {"requirement" in claim ? <>
      <h3>{claim.requirement}</h3>
      <p>{claim.explanation}</p>
      {claim.is_self_reported_only && <p>Supported only by self-reported evidence.</p>}
      <h3>Candidate evidence</h3>
      {candidates.map(({ id, item, reason }) => <div key={id}>
        <p className={styles.meta}>{id}</p>
        {item ? <>
          <strong>{item.skill} · {item.verification_status.replaceAll("_", "-")}</strong>
          <p>{item.source_type.replaceAll("_", " ")} · {item.source_id}</p>
          <blockquote><mark>{item.source_excerpt}</mark></blockquote>
          {item.verification_status === "project_backed" &&
            <p className={styles.meta}>Project descriptions can come from a résumé. Independent verification is unconfirmed.</p>}
        </> : <Missing reason={reason} />}
      </div>)}
    </> : <>
      <h3>{claim.field.replaceAll("_", " ")} · {claim.result}</h3>
      {!metadata && <p>{claim.reason}</p>}
    </>}
    <h3>{metadata ? "Saved listing check" : "Listing evidence"}</h3>
    {metadata && <p>{metadata}</p>}
    {!metadata && !excerpts.length && <Missing reason={undefined} />}
    {excerpts.map(({ id, text, reason }) => <div key={id}>
      <p className={styles.meta}>{id}</p>
      {text ? <blockquote><mark>{text}</mark></blockquote> : <Missing reason={reason} />}
    </div>)}
  </div>;
}
