import { Accordion, TableRegion } from "@/components/ui/regions";
import { definitions, metricText, variants, variantNames } from "./data";
import type { EvaluationData, MetricName } from "./data";
import "@/components/ui/primitives.css";
import styles from "./evaluation.module.css";

const yesNo = (value: boolean) => value ? "Complete" : "Pending";
const jobIds = (values: string[]) => values.length ? values.join(", ") : "None";

export function Evaluation({ data }: { data: EvaluationData }) {
  const { snapshot: s, details: d } = data;
  return <div className={styles.page}>
    <header className={styles.hero}>
      <p className={styles.eyebrow}>Evaluation</p>
      <h1>Do specialized agents improve quality enough to justify their cost and latency?</h1>
      <p>Compare three search variants on fictional profiles and synthetic listings using the saved evaluation session.</p>
    </header>
    <section className={styles.coverage} aria-labelledby="evaluation-status">
      <h2 id="evaluation-status">{s.eligible_for_final_report ? "Final-report eligible" : "Provisional evidence"}</h2>
      <p>{s.complete ? "Planned search coverage complete." : "Planned search coverage incomplete."}
        {" "}Human review and usage coverage determine whether the results support a final report.</p>
      <dl className={styles.counts}>
        <div><dt>Recorded search attempts</dt><dd>{s.recorded_attempts}/{s.expected_searches}</dd></div>
        <div><dt>Completed / partial / failed</dt><dd>{s.completed_attempts} / {s.partial_attempts} / {s.failed_attempts}</dd></div>
        <div><dt>Final cases reached</dt><dd>{d.recorded_final_cases}/{d.expected_final_cases}</dd></div>
        <div><dt>Memory pre-restart phases recorded</dt><dd>{d.recorded_memory_phases}</dd></div>
        <div><dt>Held-out search attempts recorded</dt><dd>{s.held_out_attempts}</dd></div>
        <div><dt>Gold review / claim review / usage accounting</dt><dd>{yesNo(s.gold_human_review_complete)} / {yesNo(s.claim_review_complete)} / {yesNo(s.usage_complete)}</dd></div>
      </dl>
      {s.recorded_attempts === 0 && <p>No recorded search measurements are available.</p>}
      <ul>{d.caveats.map((caveat, i) => <li key={i}>{caveat}</li>)}</ul>
    </section>

    <section aria-labelledby="comparison-title">
      <h2 id="comparison-title">Quality, latency and cost</h2>
      <p>All three variants share retrieval and deterministic eligibility gates. Retrieval only can still use embeddings and provider initialization.
        Single agent uses one model for assessment. Multi-agent uses Discovery, Matching and Verification.</p>
      <p>Pending claim review and incomplete coverage limit conclusions about any quality benefit. Search latency measures backend execution.</p>
      <TableRegion label="Evaluation comparison">
        <table className={styles.comparison}>
          <caption>Saved measurements with exact ratios and sample sizes</caption>
          <thead><tr><th scope="col">Metric</th>{variants.map((v) => <th scope="col" key={v}>{variantNames[v]}</th>)}</tr></thead>
          <tbody>{(Object.keys(definitions) as MetricName[]).map((name) => <tr key={name}>
            <th scope="row">{definitions[name][0]}</th>
            {variants.map((variant) => {
              const metric = s.metrics[variant]?.[name];
              return <td key={variant}>{metric ? metricText(metric) : "Unmeasured · field unavailable"}
                {metric?.value === null && metric.unit === "ratio" && <small>Denominator {metric.numerator}/{metric.denominator}</small>}
              </td>;
            })}
          </tr>)}</tbody>
        </table>
      </TableRegion>
      <Accordion title="Definitions and measurement boundaries">
        <dl>{Object.entries(definitions).map(([key, [label, meaning]]) => <div key={key}><dt>{label}</dt><dd>{meaning}</dd></div>)}</dl>
        <p>Relevant@5 measures five available slots per final case. Citation integrity checks references. Semantic accuracy requires human claim review.
          Ratio percentages are rounded to two decimal places, with exact counts shown alongside them.</p>
        <p>Search-stage latency includes recorded search work and differs from page-loading time. Unmeasured denominators remain visible.</p>
      </Accordion>
      <Accordion title="Usage subtotals and review coverage">
        {variants.map((v) => {
          const subtotal = d.known_subtotals[v];
          const review = d.claim_review_coverage[v];
          return <section key={v}><h3>{variantNames[v]}</h3>
            <p>Claim-reviewed outputs {review.numerator}/{review.denominator}.</p>
            <p>Known cost subtotal {subtotal.cost_usd_per_run === null ? "not separately recorded" : `${subtotal.cost_usd_per_run} USD`}.
              {" "}Known token subtotal {subtotal.tokens_per_run === null ? "not separately recorded" : subtotal.tokens_per_run}.</p>
            <p>Subtotals cover measured usage only. Complete means require complete receipts.</p>
          </section>;
        })}
      </Accordion>
    </section>

    <section aria-labelledby="scenario-title">
      <h2 id="scenario-title">Inspect development scenarios</h2>
      <p>These saved examples show job IDs from the synthetic corpus. Gold expectations and claim review have separate sign-offs.</p>
      {d.examples.length === 0 && <p>No public development examples are available.</p>}
      {d.examples.map((example) => <Accordion key={example.scenario_id + example.variant}
        title={example.scenario_id + " · " + variantNames[example.variant as keyof typeof variantNames]}>
        <h3>Requirements</h3>
        <dl>
          <div><dt>Work modes</dt><dd>{example.constraints.allowed_work_modes.join(", ") || "None"}</dd></div>
          <div><dt>Office cities</dt><dd>{example.constraints.allowed_cities.join(", ") || "None selected"}</dd></div>
          <div><dt>Require India-eligible remote</dt><dd>{String(example.constraints.require_india_remote_if_remote)}</dd></div>
          <div><dt>Require current-student eligibility</dt><dd>{String(example.constraints.require_student_eligible)}</dd></div>
          <div><dt>Exclude completed-degree requirement</dt><dd>{String(example.constraints.exclude_completed_degree_required)}</dd></div>
          <div><dt>Maximum required experience</dt><dd>{example.constraints.max_required_yoe} years</dd></div>
          <div><dt>Excluded keyword count</dt><dd>{example.constraints.excluded_keyword_count}</dd></div>
        </dl>
        <h3>Expected outcome</h3>
        <p>Status {example.expected.statuses.join(", ")}. Relevant eligible jobs {jobIds(example.expected.relevant_job_ids)}.
          {" "}Required review jobs {jobIds(example.expected.required_review_job_ids)}.</p>
        <h3>Saved outcome</h3>
        {example.observed ? <>
          <p>Status {example.observed.status}. Accepted {jobIds(example.observed.shortlist)}.
            {" "}Needs review {jobIds(example.observed.needs_review)}. Rejected {jobIds(example.observed.rejected)}.</p>
          <p>Automated checks passed {example.observed.checks_passed}/{example.observed.checks_total}.</p>
        </> : <p>No run recorded for this case and variant.</p>}
        <p>Gold review {yesNo(example.gold_review_complete)}. Claim review {yesNo(example.claim_review_complete)}.</p>
      </Accordion>)}
    </section>

    <section aria-labelledby="failure-title">
      <h2 id="failure-title">Provider failure and accounting diagnostics</h2>
      {d.failure_case.recorded_failures.length ? <>
        <p>Recorded stop {d.failure_case.stop_reason ?? "unavailable"}.</p>
        <ul>{d.failure_case.recorded_failures.map((failure, i) => <li key={i}>
          {failure.category} · HTTP {failure.http_status ?? "unavailable"} · API {failure.api_status ?? "unavailable"} ·
          {" "}Usage receipt {failure.usage_available ? "available" : "missing"}
        </li>)}</ul>
      </> : <p>No provider failure diagnostic was recorded.</p>}
      <p>{d.failure_case.application_repair}</p>
      <p>{d.failure_case.provider_availability}</p>
    </section>

    <Accordion title="Source, models and reproducibility">
      <p>Saved at <time dateTime={s.generated_at}>{s.generated_at}</time>. Execution {s.is_live_run ? "live" : "unavailable"}.</p>
      <p>Models in recorded role order — matching/verification, discovery, embedding.</p>
      <ol>{s.model_ids.map((model, i) => <li key={i}><code>{model}</code></li>)}</ol>
      <dl>
        <div><dt>Source SHA-256</dt><dd><code>{s.source_sha256}</code></dd></div>
        <div><dt>Dataset SHA-256</dt><dd><code>{s.dataset_sha256}</code></dd></div>
        <div><dt>Execution dataset SHA-256</dt><dd><code>{s.execution_dataset_sha256}</code></dd></div>
        <div><dt>Configuration SHA-256</dt><dd><code>{s.configuration_sha256 ?? "Not recorded"}</code></dd></div>
      </dl>
      <p>Each split lists scenario count followed by recorded search attempts.</p>
      <ul>{Object.entries(d.split_scenarios).map(([split, count]) => <li key={split}>
        {split} · {count} scenarios · {d.split_attempts[split as keyof typeof d.split_attempts] ?? 0} recorded attempts
      </li>)}</ul>
      <p>The source hash identifies this saved session. Prompt and corpus configuration identity is unavailable.
        Broader conclusions require completed coverage, reviewed labels and complete usage accounting.</p>
    </Accordion>
  </div>;
}
