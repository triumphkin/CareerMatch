import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, beforeEach, expect, test, vi } from "vitest";
import { Results } from "@/features/results/results";
import { api } from "@/lib/api/client";
import type { EvidenceSnapshot, SearchResult } from "@/lib/api/generated/web-contract";
import { isDto } from "@/lib/api/schemas";
import resultFixture from "../../../tests/fixtures/web/pass_unknown_reject.json";
import snapshotFixture from "../../../tests/fixtures/web/evidence_snapshot.json";
import receipt from "../../../tests/fixtures/web/feedback_response.json";

let result: SearchResult;
let snapshot: EvidenceSnapshot;
// jsdom lacks native dialogs. Playwright covers real scrolling, focus and close.
const dialog = HTMLDialogElement.prototype;
const missingMethods = (["showModal", "close"] as const).filter((method) => !dialog[method]);
for (const method of missingMethods) {
  dialog[method] = function (this: HTMLDialogElement) { this.open = method === "showModal"; };
}
afterAll(() => { for (const method of missingMethods) Reflect.deleteProperty(dialog, method); });
beforeEach(() => {
  const run = structuredClone(resultFixture.payload);
  const evidence = structuredClone(snapshotFixture.payload);
  if (!isDto("SearchResult", run) || !isDto("EvidenceSnapshot", evidence)) throw new Error("Invalid fixture");
  result = run;
  snapshot = evidence;
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.spyOn(api, "call").mockResolvedValue(snapshot);
});

async function show() {
  await act(async () => { render(<Results result={result} />); });
}

test.each([
  ["completed", "No eligible matches"], ["failed", "Search failed"], ["partial", "Partial results"],
] as const)("distinguishes %s with no jobs and incomplete usage", async (status, message) => {
  result = { ...result, status, shortlist: [], needs_review_list: [], rejected_counterfactuals: [],
    usage_complete: false, total_tokens: null, estimated_cost_usd: null };
  await show();
  expect(screen.getByText(new RegExp(message))).toBeVisible();
  expect(screen.getByText(/Usage incomplete/)).toHaveTextContent("totals unavailable");
  expect(screen.queryByText(/0 tokens|\$0/)).toBeNull();
  expect(api.call).not.toHaveBeenCalled();
});

test.each(["review", "rejection", "partial"] as const)("retains %s results without a shortlist", async (kind) => {
  result.shortlist = [];
  if (kind === "review") result.rejected_counterfactuals = [];
  if (kind === "rejection") result.needs_review_list = [];
  if (kind === "partial") result.status = "partial";
  await show();
  expect(screen.queryByText(/No eligible matches/)).toBeNull();
  if (kind !== "review") expect(screen.getByText(/Three years exceeds/)).toBeVisible();
  if (kind !== "rejection") expect(screen.getByText(/Student eligibility needs review/)).toBeVisible();
  if (kind === "partial") expect(screen.getByText(/Partial results/)).toBeVisible();
});

test.each([1, 5])("renders %i retrieval-only roles in server order without scores or extra claims", async (count) => {
  const first = { ...result.shortlist[0]!, supported_matches: [], internal_rank_score: 0.937 };
  const jobs = ["job_008", "job_006", "job_004", "job_007", "job_005"].map((job_id) => ({
    ...first, job_id, constraint_checks: first.constraint_checks.map((check) => ({
      ...check, source_excerpt_ids: check.source_excerpt_ids.map((id) => id.replace(first.job_id, job_id)),
    })),
  }));
  const run = { ...result, system_variant: "retrieval_only", shortlist: jobs.slice(0, count),
    needs_review_list: [], rejected_counterfactuals: [] };
  if (!isDto("SearchResult", run)) throw new Error("Invalid retrieval fixture");
  result = run;
  await show();
  const cards = screen.getAllByRole("article");
  expect(cards).toHaveLength(count);
  cards.forEach((card, index) => {
    expect(card).toHaveTextContent(jobs[index]!.job_id);
    expect(card).toHaveTextContent("Retrieval only");
    expect(card).not.toHaveTextContent(/%|0\.937/);
  });
  expect(screen.queryByText(/Inspect evidence/)).toBeNull();
});

test("renders text inertly, distinguishes self-reports, and shows exact saved excerpts", async () => {
  const job = result.shortlist[0]!;
  const claim = job.supported_matches[0]!;
  claim.is_self_reported_only = true;
  claim.candidate_evidence_ids = [Object.keys(snapshot.candidate_evidence)[1]!];
  claim.explanation = "<img src=x onerror=alert(1)>";
  job.gaps = ["Missing SQL"];
  result.needs_review_list[0]!.source_url = "javascript:alert(1)";
  await show();
  const [first, second] = screen.getAllByRole("article");
  expect(first).toHaveTextContent("Missing SQL");
  expect(first).toHaveTextContent(claim.explanation);
  expect(first!.querySelector("img")).toBeNull();
  expect(within(first!).getByRole("link", { name: /Illustrative source/ })).toHaveAttribute("rel", "noopener noreferrer");
  expect(within(second!).queryByRole("link")).toBeNull();
  fireEvent.click(within(first!).getByText(/Inspect evidence/));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("self-reported");
  expect([...dialog.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual([
    snapshot.candidate_evidence[claim.candidate_evidence_ids[0]]!.source_excerpt,
    snapshot.jobs[job.job_id]!.excerpts[claim.job_excerpt_ids[0]],
  ]);
});

test("ignores stale evidence after switching runs and allows a failed read to be retried", async () => {
  const late = Promise.withResolvers<EvidenceSnapshot>();
  vi.mocked(api.call).mockReturnValueOnce(late.promise).mockRejectedValueOnce(new Error());
  const view = render(<Results result={result} />);
  const current = { ...result, run_id: "run_current" };
  view.rerender(<Results result={current} />);
  await act(async () => late.resolve(snapshot));
  expect(screen.getByText(/could not be verified/)).toBeVisible();
  vi.mocked(api.call).mockResolvedValueOnce({ ...snapshot, run_id: current.run_id });
  await act(async () => { fireEvent.click(screen.getByText("Retry evidence")); });
  expect(screen.queryByText(/could not be verified/)).toBeNull();
});

test("duplicate clicks, lost responses and unrelated receipts cannot confirm a vote", async () => {
  await show();
  const button = within(screen.getAllByRole("article")[0]!).getByText("Relevant");
  const saved = { ...receipt.payload, relevance: "relevant" as const };
  const call = vi.mocked(api.call).mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ ...saved, job_id: "job_002" }).mockResolvedValueOnce(saved);
  await act(async () => { fireEvent.click(button); fireEvent.click(button); });
  expect(screen.getByText(/Couldn’t confirm/)).toBeVisible();
  await act(async () => { fireEvent.click(screen.getByText(/Retry feedback/)); });
  expect(screen.queryByText(/Feedback saved/)).toBeNull();
  await act(async () => { fireEvent.click(screen.getByText(/Retry feedback/)); });
  expect(screen.getByText(/Feedback saved · Relevant/)).toBeVisible();
  const votes = call.mock.calls.filter(([path]) => path === "POST /feedback");
  expect(votes).toHaveLength(3);
  expect(new Set(votes.map(([, options]) => options.key)).size).toBe(1);
  expect(votes[0]![1].body).toEqual({ run_id: result.run_id, job_id: "job_001", relevance: "relevant" });
});
