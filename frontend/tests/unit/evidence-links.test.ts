import { expect, test } from "vitest";
import { jobSource, resolveEvidence, safeSourceUrl, sameRun } from "@/features/results/evidence-links";
import { isDto } from "@/lib/api/schemas";
import resultFixture from "../../../tests/fixtures/web/pass_unknown_reject.json";
import snapshotFixture from "../../../tests/fixtures/web/evidence_snapshot.json";

function fixture() {
  const result: unknown = structuredClone(resultFixture.payload);
  const snapshot: unknown = structuredClone(snapshotFixture.payload);
  if (!isDto("SearchResult", result) || !isDto("EvidenceSnapshot", snapshot)) throw new Error("Invalid fixture");
  const job = result.shortlist[0]!;
  return { result, snapshot, job, claim: job.supported_matches[0]! };
}

test.each(["run_id", "profile_id", "profile_version", "preference_version", "provenance"] as const)(
  "rejects a different snapshot %s", (field) => {
    const { result, snapshot } = fixture();
    expect(sameRun(result, snapshot)).toBe(true);
    const value = snapshot[field];
    const changed = typeof value === "object" ? { ...value, source_mode: "live_listings" }
      : typeof value === "number" ? value + 1 : value + "_other";
    expect(sameRun(result, { ...snapshot, [field]: changed })).toBe(false);
  },
);

test("preserves citation order, including explicit redactions and unresolved or foreign IDs", () => {
  const { snapshot, job, claim } = fixture();
  const [a, b] = Object.keys(snapshot.candidate_evidence) as [string, string];
  snapshot.unavailable_references.push({ reference_id: "job_001_ex_08", reason_code: "redacted" });
  claim.candidate_evidence_ids = [b, a, "ev_missing"];
  claim.job_excerpt_ids = ["job_001_ex_03", "job_001_ex_02", "job_002_ex_01", "job_001_ex_08"];
  const { candidates, excerpts } = resolveEvidence(snapshot, { job, claim });
  expect(candidates.map((row) => row.item?.evidence_id)).toEqual([b, a, undefined]);
  const texts = snapshot.jobs[job.job_id]!.excerpts;
  expect(excerpts.map((row) => row.text)).toEqual([texts.job_001_ex_03, texts.job_001_ex_02, undefined, undefined]);
  expect(excerpts[3]?.reason).toBe("redacted");
});

test.each(["job_id", "title", "company", "source_url", "captured_at"] as const)(
  "does not attach another listing's %s", (field) => {
    const { snapshot, job, claim } = fixture();
    snapshot.jobs[job.job_id]![field] = "different";
    expect(jobSource(snapshot, job)).toBeNull();
    expect(resolveEvidence(snapshot, { job, claim }).excerpts[0]?.text).toBeUndefined();
  },
);

test.each(["profile_id", "evidence_id"] as const)("rejects mismatched candidate %s", (field) => {
  const { snapshot, job, claim } = fixture();
  snapshot.candidate_evidence[claim.candidate_evidence_ids[0]]![field] = "different";
  expect(resolveEvidence(snapshot, { job, claim }).candidates[0]?.item).toBeNull();
});

test("failed checks require the matching saved gate and exact reference", () => {
  const { snapshot, result } = fixture();
  const job = result.rejected_counterfactuals[0]!;
  const claim = job.failed_constraints[0];
  const resolve = () => resolveEvidence(snapshot, { job, claim }).excerpts[0]?.text;
  expect(resolve()).toBe(snapshot.jobs[job.job_id]!.excerpts.job_003_ex_04);
  claim.source_excerpt_ids = ["job_003_ex_01"];
  expect(resolve()).toBeUndefined();
  claim.source_excerpt_ids = ["job_003_ex_04"];
  claim.reason = "Changed reason";
  expect(resolve()).toBeUndefined();
});

test.each(["Listing is closed.", "Listing is a duplicate."])("saved status metadata only — %s", (reason) => {
  const { snapshot, result } = fixture();
  const job = result.rejected_counterfactuals[0]!;
  const claim = { field: "listing_status", result: "fail", reason, source_excerpt_ids: [] } as const;
  const check = { ...claim, source_excerpt_ids: [] };
  snapshot.jobs[job.job_id]!.constraint_checks[0] = check;
  expect(resolveEvidence(snapshot, { job, claim: check })).toMatchObject({ metadata: reason, excerpts: [] });
});

test.each(["javascript:alert(1)", "data:text/html,abc", "//example.org", "https://", "https://a@b.org",
  "https://example.org\n", "http:\\\\host", "file:///tmp"])("blocks unsafe URL %s", (value) => {
  expect(safeSourceUrl(value)).toBeNull();
});

test.each(["http", "https"])("allows absolute %s links", (protocol) => {
  const url = protocol + "://example.org/role";
  expect(safeSourceUrl(url)?.href).toBe(url);
});
