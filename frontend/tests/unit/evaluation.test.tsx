import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { Evaluation } from "@/features/evaluation/evaluation";
import { definitions, evaluationData, metricText, variants } from "@/features/evaluation/data";
import type { Metric } from "@/lib/api/generated/web-contract";
import type { MetricName } from "@/features/evaluation/data";

test("every comparison cell agrees with the generated measurement", () => {
  const data = evaluationData();
  render(<Evaluation data={data} />);
  const region = screen.getByRole("region", { name: "Evaluation comparison" });
  expect(region).toHaveAttribute("tabindex", "0");
  for (const key of Object.keys(definitions) as MetricName[]) {
    const row = within(region).getByRole("rowheader", { name: definitions[key][0] }).closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    variants.forEach((variant, index) => {
      const metric = data.snapshot.metrics[variant]![key]!;
      expect(cells[index]).toHaveTextContent(metricText(metric));
    });
  }
  expect(screen.getByText("Provisional evidence")).toBeVisible();
  expect(screen.getByText(data.snapshot.recorded_attempts + "/" + data.snapshot.expected_searches)).toBeVisible();
  expect(screen.getByText(/Pending claim review/)).toBeVisible();
});

test.each(["pending_review", "no_coverage", "incomplete_usage"] as const)(
  "explains %s without inventing zero measurements", (missing_reason) => {
    const metric: Metric = { value: null, missing_reason, numerator: 0, denominator: 0, sample_size: 0, unit: "ratio" };
    expect(metricText(metric)).toMatch(/Unmeasured|Unavailable/);
    expect(metricText(metric)).not.toMatch(/0\.00%/);
  },
);

test("formats fractions, known zero and fractional costs faithfully", () => {
  expect(metricText({ value: 1 / 3, numerator: 1, denominator: 3, sample_size: 3, unit: "ratio", missing_reason: null }))
    .toBe("1/3 (33.33%)");
  expect(metricText({ value: 0, numerator: 0, denominator: 7, sample_size: 7, unit: "ratio", missing_reason: null }))
    .toBe("0/7 (0.00%)");
  expect(metricText({ value: .0002149857142857143, numerator: null, denominator: null, sample_size: 7, unit: "usd", missing_reason: null }))
    .toBe("0.0002149857142857143 USD (n=7)");
});

test.each([true, false])("coverage and final eligibility are distinct when complete=%s", (complete) => {
  const data = structuredClone(evaluationData());
  Object.assign(data.snapshot, { complete, eligible_for_final_report: complete,
    gold_human_review_complete: complete, claim_review_complete: complete, usage_complete: complete });
  render(<Evaluation data={data} />);
  expect(screen.getByRole("heading", { name: complete ? "Final-report eligible" : "Provisional evidence" })).toBeVisible();
  expect(screen.getByText(complete ? /Planned search coverage complete\./ : /Planned search coverage incomplete/)).toBeVisible();
});

test("empty data and absent runs retain explicit missingness", () => {
  const data = structuredClone(evaluationData());
  data.snapshot.recorded_attempts = 0;
  data.snapshot.metrics = {};
  data.details.examples = [];
  data.details.failure_case.recorded_failures = [];
  render(<Evaluation data={data} />);
  expect(screen.getByText("No recorded search measurements are available.")).toBeVisible();
  expect(screen.getByText("No public development examples are available.")).toBeVisible();
  expect(screen.getAllByText("Unmeasured · field unavailable")).toHaveLength(variants.length * Object.keys(definitions).length);
});

test("scenario inspection uses exact saved IDs, constraints and review flags", () => {
  const data = structuredClone(evaluationData());
  const example = data.details.examples[0]!;
  example.observed = null;
  data.details.examples = [example];
  render(<Evaluation data={data} />);
  fireEvent.click(screen.getByText(example.scenario_id + " · Retrieval only"));
  expect(screen.getByText("No run recorded for this case and variant.")).toBeVisible();
  expect(screen.getByText(/Expected outcome/)).toBeVisible();
  expect(screen.getByText(/Relevant eligible jobs/)).toHaveTextContent(example.expected.relevant_job_ids.join(", "));
  expect(screen.getByText("Gold review Pending. Claim review Pending.")).toBeVisible();
});

test("safe failure diagnostics, source hashes and incomplete usage are inspectable without network", () => {
  const fetch = vi.fn(() => { throw new Error("Unexpected request"); });
  vi.stubGlobal("fetch", fetch);
  const data = evaluationData();
  render(<Evaluation data={data} />);
  expect(screen.getByText(/HTTP 503/)).toHaveTextContent("Usage receipt missing");
  expect(screen.getByText(data.details.failure_case.application_repair)).toBeVisible();
  expect(screen.getByText(/Known cost subtotal 0.04572072 USD/)).toBeInTheDocument();
  expect(screen.getByText(data.snapshot.source_sha256)).toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

test("long artifact caveats remain inert text", () => {
  const data = structuredClone(evaluationData());
  const text = "<script>alert(1)</script> " + "Long qualification ".repeat(200);
  data.details.caveats = [text];
  const { container } = render(<Evaluation data={data} />);
  expect(screen.getByText(text.trim())).toBeVisible();
  expect(container.querySelector("script")).toBeNull();
});
