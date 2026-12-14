import type {
  ConstraintCheck, EvidenceSnapshot, JobAssessment, JobSource, RejectedJob, SearchResult, SupportedMatch,
} from "@/lib/api/generated/web-contract";

export type Listing = JobAssessment | RejectedJob;
export type Selection = { job: Listing; claim: SupportedMatch | ConstraintCheck };

export function safeSourceUrl(raw: string) {
  if (!/^https?:\/\/[^/]/i.test(raw) || /[\s\\\p{Cc}]/u.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.hostname && !url.username && !url.password ? url : null;
  } catch { return null; }
}

export function sameRun(result: SearchResult, snapshot: EvidenceSnapshot) {
  const a = result.provenance;
  const b = snapshot.provenance;
  return result.run_id === snapshot.run_id && result.profile_id === snapshot.profile_id
    && result.profile_version === snapshot.profile_version && result.preference_version === snapshot.preference_version
    && a.source_mode === b.source_mode && a.execution_mode === b.execution_mode
    && a.used_mock_fallback === b.used_mock_fallback && a.recording_id === b.recording_id
    && a.recorded_at === b.recorded_at && a.model_ids.length === b.model_ids.length
    && a.model_ids.every((id, index) => id === b.model_ids[index]);
}

export function jobSource(snapshot: EvidenceSnapshot, job: Listing) {
  const source = snapshot.jobs[job.job_id];
  if (!source || source.job_id !== job.job_id || source.title !== job.title || source.company !== job.company) return null;
  if ("captured_at" in job && (source.source_url !== job.source_url
    || Date.parse(source.captured_at) !== Date.parse(job.captured_at))) return null;
  return source;
}

// Hydration can omit unavailable excerpt IDs from a saved gate. Never add
// citations from an adjacent gate or substitute a different saved reason.
function pinnedCheck(source: JobSource, check: ConstraintCheck) {
  return source.constraint_checks.find((item) => item.field === check.field
    && item.result === check.result && item.reason === check.reason);
}

export function resolveEvidence(snapshot: EvidenceSnapshot, { job, claim }: Selection) {
  const source = jobSource(snapshot, job);
  const missing = new Map(snapshot.unavailable_references.map((ref) => [ref.reference_id, ref.reason_code]));
  const check = source && "field" in claim ? pinnedCheck(source, claim) : undefined;
  const candidates = "candidate_evidence_ids" in claim ? claim.candidate_evidence_ids : [];
  const excerpts = "job_excerpt_ids" in claim ? claim.job_excerpt_ids : claim.source_excerpt_ids;
  return {
    candidates: candidates.map((id) => {
      const item = snapshot.candidate_evidence[id];
      const valid = item && item.evidence_id === id && item.profile_id === snapshot.profile_id;
      return { id, reason: missing.get(id), item: valid && !missing.has(id) ? item : null };
    }),
    excerpts: excerpts.map((id) => {
      const cited = !("field" in claim) || check?.source_excerpt_ids.includes(id);
      const valid = cited && !missing.has(id) && id.startsWith(job.job_id + "_ex_");
      return { id, reason: missing.get(id), text: valid ? source?.excerpts[id] : undefined };
    }),
    metadata: check && !excerpts.length && check.field === "listing_status" ? check.reason : null,
  };
}
