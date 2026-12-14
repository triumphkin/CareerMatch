import saved from "@/content/evaluation.generated.json";
import type { EvaluationSnapshot, Metric } from "@/lib/api/generated/web-contract";
import { isDto } from "@/lib/api/schemas";

type Example = Omit<(typeof saved.details.examples)[number], "observed"> & {
  observed: (typeof saved.details.examples)[number]["observed"] | null;
};
export type EvaluationData = {
  snapshot: EvaluationSnapshot;
  details: Omit<typeof saved.details, "examples"> & { examples: Example[] };
};
export function evaluationData(): EvaluationData {
  const snapshot: unknown = saved.snapshot;
  if (!isDto("EvaluationSnapshot", snapshot)) throw new Error("Evaluation artifact is invalid");
  return { snapshot, details: saved.details };
}

export const variants = ["retrieval_only", "single_agent", "multi_agent"] as const;
export const variantNames = {
  retrieval_only: "Retrieval only",
  single_agent: "Single agent",
  multi_agent: "Multi-agent",
};
export const definitions = {
  relevant_at_5: ["Relevant@5", "Relevant accepted jobs divided by five slots per normal final case, including memory and injection probes."],
  returned_precision: ["Returned precision", "Relevant accepted jobs divided by all accepted jobs, using final phases."],
  hard_constraint_violation_rate: ["Hard-constraint violations", "Known-fail accepted jobs divided by accepted jobs across all search phases."],
  unsupported_claim_rate: ["Unsupported claims", "Human-labeled unsupported atomic claims divided by reviewed atomic claims across returned prose."],
  unknown_handling_accuracy: ["Unknown handling", "Gold unknown jobs returned for review divided by all gold unknown jobs. Missing jobs count as incorrect."],
  memory_correctness: ["Memory correctness", "Memory scenarios passing both phases in distinct workers divided by completed final memory cases."],
  abstention_accuracy: ["Abstention accuracy", "Completed searches returning empty accepted and review lists divided by true-abstention final cases."],
  latency_median_ms: ["Median search latency", "Median measured search-stage latency in milliseconds, including recorded partial attempts."],
  latency_p95_ms: ["p95 search latency", "95th percentile search-stage latency in milliseconds, using nearest rank."],
  tokens_per_search: ["Tokens per search", "Total measured tokens divided by actual searches, including pre-restart searches."],
  cost_per_search_usd: ["Estimated USD per search", "Estimated measured USD divided by actual searches, including pre-restart searches."],
} as const;

export type MetricName = keyof typeof definitions;

export const missingReasons = {
  no_coverage: "Unmeasured · no coverage",
  pending_review: "Unmeasured · pending human claim review",
  incomplete_usage: "Unavailable · incomplete usage",
};
export function metricText(metric: Metric) {
  if (metric.value === null) return metric.missing_reason
    ? missingReasons[metric.missing_reason] : "Unmeasured";
  if (metric.unit === "ratio") {
    return `${metric.numerator}/${metric.denominator} (${(metric.value * 100).toFixed(2)}%)`;
  }
  const unit = { milliseconds: "ms", tokens: "tokens", usd: "USD" }[metric.unit];
  return `${metric.value} ${unit} (n=${metric.sample_size})`;
}
