import { gatewayRoutes } from "./generated/web-contract";
import artifact from "./generated/wire-schema.json";
import type {
  Capabilities, DeletionStatus, EventPage, PlannedWebContracts, SearchTask,
} from "./generated/web-contract";

export type Contracts = PlannedWebContracts;
export type Contract = keyof Contracts;
export type Endpoint = keyof typeof gatewayRoutes;
export const routes = gatewayRoutes;
export const messages = artifact.safe_error_messages;
export const errorStatuses = artifact.error_http_status;
export const identifier = /^[A-Za-z0-9_-]{1,128}$/;
export const secretToken = /^[A-Za-z0-9_-]{43,128}$/;
export const operationKey = /^[A-Za-z0-9_-]{32,128}$/;
export const uploadLimits = {
  max_pdf_bytes: 3_145_728, max_request_bytes: 3_670_016,
  max_text_chars: 100_000, max_name_chars: 200, accepted_media_types: ["application/pdf"],
} as const;
export const activeTask = (task: SearchTask) => task.poll_after_ms !== null;
export const textInput = (value: string, max: number) =>
  Boolean(value.trim()) && !value.includes("\0") && Array.from(value).length <= max;

type Schema = {
  $ref?: string;
  type?: "string" | "boolean" | "integer" | "number" | "null" | "object" | "array";
  const?: unknown;
  enum?: unknown[];
  anyOf?: Schema[];
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  exclusiveMinimum?: number;
  maximum?: number;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean | Schema;
  propertyNames?: Schema;
  patternProperties?: Record<string, Schema>;
  maxProperties?: number;
  format?: string;
};
const definitions = artifact.$defs as Record<string, Schema>;
const patterns = new Map<string, RegExp>();
function matchesPattern(pattern: string, value: string) {
  let matcher = patterns.get(pattern);
  if (!matcher) {
    matcher = new RegExp(pattern, "u");
    patterns.set(pattern, matcher);
  }
  return matcher.test(value);
}

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matches(schema: Schema, value: unknown): boolean {
  if (schema.$ref) {
    const name = schema.$ref.slice("#/$defs/".length);
    const definition = definitions[name];
    return !!definition && matches(definition, value) && consistent(name, value);
  }
  if (schema.anyOf && !schema.anyOf.some((option) => matches(option, value))) return false;
  if ("const" in schema && schema.const !== value) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  switch (schema.type) {
    case "string": {
      if (typeof value !== "string" || (schema.pattern && !matchesPattern(schema.pattern, value))) return false;
      if (schema.pattern?.startsWith("^\\d{4}-") && !Number.isFinite(Date.parse(value))) return false;
      if (schema.minLength === undefined && schema.maxLength === undefined) return true;
      const length = Array.from(value).length;
      return length >= (schema.minLength ?? 0) && length <= (schema.maxLength ?? Infinity);
    }
    case "integer":
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        && (schema.type !== "integer" || Number.isSafeInteger(value))
        && value >= (schema.minimum ?? -Infinity) && value > (schema.exclusiveMinimum ?? -Infinity)
        && value <= (schema.maximum ?? Infinity);
    case "boolean": return typeof value === "boolean";
    case "null": return value === null;
    case "array":
      return Array.isArray(value) && value.length >= (schema.minItems ?? 0)
        && value.length <= (schema.maxItems ?? Infinity)
        && (!schema.items || value.every((item) => matches(schema.items!, item)));
    case "object": {
      if (!record(value) || schema.required?.some((key) => !Object.hasOwn(value, key))) return false;
      const entries = Object.entries(value);
      if (entries.length > (schema.maxProperties ?? Infinity)) return false;
      return entries.every(([key, item]) => {
        if (schema.propertyNames && !matches(schema.propertyNames, key)) return false;
        if (schema.properties && Object.hasOwn(schema.properties, key)) return matches(schema.properties[key]!, item);
        const applicable = Object.entries(schema.patternProperties ?? {}).filter(([pattern]) => matchesPattern(pattern, key));
        if (applicable.length) return applicable.every(([, rule]) => matches(rule, item));
        // For a patterned map every key must match the declared key pattern.
        if (schema.patternProperties) return false;
        if (typeof schema.additionalProperties === "object") return matches(schema.additionalProperties, item);
        return schema.additionalProperties !== false;
      });
    }
    default: return true;
  }
}

const time = (value: string) => Date.parse(value);
const unique = (values: readonly unknown[]) => new Set(values).size === values.length;

function validCapabilities(value: Capabilities) {
  const { fresh_extraction, fresh_execution, provider, budget, queue, sources } = value;
  return value.contract_version === 1
    && Object.entries(uploadLimits).every(([key, expected]) =>
      key === "accepted_media_types" || value.upload_limits[key as keyof Capabilities["upload_limits"]] === expected)
    && unique(sources.map((source) => source.source_mode))
    && unique(value.supported_variants) && unique(value.supported_cities) && unique(value.supported_work_modes)
    && (!fresh_extraction.available || (provider.available && budget.available && Object.values(value.extraction_readiness).every(Boolean)))
    && (!fresh_execution.available || (provider.available && budget.available && queue.available
      && sources.some((source) => source.source_mode === "synthetic" && source.available)));
}

function validTask(task: SearchTask) {
  const { status, finished_at, active_stage, error, cancellation_requested, started_at, created_at, provenance } = task;
  const terminal = !["queued", "running", "cancelling"].includes(status);
  const times = [created_at, started_at, finished_at].filter((value): value is string => value !== null).map(time);
  return task.legacy_status === artifact.task_to_legacy[status]
    && terminal === (task.poll_after_ms === null) && terminal === (finished_at !== null) && terminal === (active_stage === null)
    && (status !== "queued" || (active_stage === "queued" && !started_at && !cancellation_requested))
    && (!["running", "cancelling", "completed", "partial"].includes(status) || started_at !== null)
    && (!["running", "cancelling"].includes(status) || active_stage !== "queued")
    && (!["cancelling", "cancelled"].includes(status) || cancellation_requested)
    && (status !== "running" || !cancellation_requested)
    && (status === "partial" || (error !== null) === ["failed", "timed_out"].includes(status))
    && (status !== "timed_out" || error?.code === "deadline_exceeded")
    && times.every((value, i) => i === 0 || value >= times[i - 1]!)
    && provenance.source_mode === "synthetic" && provenance.execution_mode !== "recorded_real";
}

function validDeletion(value: DeletionStatus) {
  const requested = time(value.requested_at);
  return time(value.expires_at) > requested && (value.status === "deleted"
    ? value.deleted_at !== null && time(value.deleted_at) >= requested && value.work_drained && value.poll_after_ms === null
    : value.deleted_at === null && value.poll_after_ms !== null);
}

function validEvents(page: EventPage) {
  let cursor = page.after_seq;
  for (const event of page.events) {
    if (event.task_id !== page.task_id || event.seq <= cursor || event.run_id !== page.events[0]?.run_id) return false;
    cursor = event.seq;
  }
  return cursor === page.next_after_seq && (!page.has_more || page.events.length > 0);
}

// Called after JSON Schema validation, including on nested definitions.
function consistent(name: string, input: unknown): boolean {
  switch (name) {
    case "Availability":
    case "SourceAvailability": {
      const value = input as Capabilities["sources"][number];
      return value.available === (value.reason_code === null)
        && (value.source_mode !== "live_listings" || (!value.available && value.reason_code === "in_development"));
    }
    case "Capabilities": return validCapabilities(input as Capabilities);
    case "SessionView": {
      const value = input as Contracts["SessionView"];
      return time(value.expires_at) > time(value.created_at);
    }
    case "DeletionStatus": return validDeletion(input as DeletionStatus);
    case "SafeError": {
      const value = input as Contracts["ErrorResponse"]["error"];
      return value.message === messages[value.code];
    }
    case "ProfileTextInput": {
      const { name, raw_text } = input as Contracts["ProfileTextInput"];
      return textInput(name, uploadLimits.max_name_chars) && textInput(raw_text, uploadLimits.max_text_chars);
    }
    case "SearchTaskInput": {
      const value = input as Contracts["SearchTaskInput"];
      return textInput(value.user_query, 4000);
    }
    case "HardConstraints": {
      const { allowed_work_modes, allowed_cities } = input as Contracts["ConfirmInput"]["hard_constraints"];
      return unique(allowed_work_modes) && unique(allowed_cities)
        && (allowed_cities.length > 0 || allowed_work_modes.every((mode) => mode === "remote"));
    }
    case "UserStatement": {
      const value = input as NonNullable<Contracts["ConfirmInput"]["self_reported_skills"]>[number];
      return textInput(value.skill, 200) && textInput(value.statement, 5000);
    }
    case "ConfirmInput": {
      const value = input as Contracts["ConfirmInput"];
      return unique(value.confirmed_evidence_ids ?? [])
        && unique((value.self_reported_skills ?? []).map((item) => item.skill.trim().toLowerCase()));
    }
    case "HardPatch":
    case "SoftPatch": {
      const values = Object.values(input as object);
      return values.length > 0 && values.every((value) => value !== null);
    }
    case "PreferencePatch": {
      const value = input as Contracts["PreferencePatch"];
      return textInput(value.reason, 1000) && (value.hard_constraints != null || value.soft_preferences != null)
        && Object.values(value).every((item) => item !== null);
    }
    case "ProfileView": {
      const value = input as Contracts["ProfileView"];
      return value.is_confirmed === (value.preferences !== null)
        && (!value.preferences || value.preferences.profile_id === value.profile_id)
        && value.evidence.every((item) => item.profile_id === value.profile_id)
        && unique(value.evidence.map((item) => item.evidence_id))
        && (value.origin === "personal") === (value.extraction_operation_id !== null);
    }
    case "ExtractionPreview": {
      const value = input as Contracts["ExtractionPreview"];
      return value.available === (value.text !== null)
        && value.available === (value.origin !== "unavailable") && (value.available || !value.truncated);
    }
    case "ExtractionOperation": {
      const value = input as Contracts["ExtractionOperation"];
      return (value.status === "succeeded") === (value.profile_id !== null)
        && (value.status === "pending") === (value.poll_after_ms !== null)
        && (value.status === "failed" || value.status === "indeterminate") === (value.error !== null)
        && (value.status !== "indeterminate" || value.error?.code === "extraction_indeterminate");
    }
    case "Provenance": {
      const value = input as SearchTask["provenance"];
      const recorded = value.execution_mode === "recorded_real";
      return recorded === (value.recorded_at !== null) && recorded === (value.recording_id !== null)
        && (value.execution_mode === "illustrative" ? value.used_mock_fallback && !value.model_ids.length
          : !value.used_mock_fallback && value.model_ids.length > 0);
    }
    case "SearchTask": return validTask(input as SearchTask);
    case "ProgressEvent": {
      const { kind, stage, attempt } = input as Contracts["ProgressEvent"];
      return (kind !== "task_queued" || (stage === "queued" && attempt === 0))
        && (kind !== "task_started" || stage === "discovery")
        && (!kind.startsWith("stage_") || stage !== "queued")
        && (kind !== "correction_requested" || (stage === "verification" && attempt === 1))
        && (!["task_completed", "task_partial", "task_failed", "task_timed_out", "task_cancelled"].includes(kind) || stage === "finalizing")
        && (attempt !== 1 || ["matching", "verification", "finalizing"].includes(stage));
    }
    case "EventPage": return validEvents(input as EventPage);
    case "TraceResponse": {
      const value = input as Contracts["TraceResponse"];
      return value.page.task_id === value.task_id && value.page.events.every((event) => event.run_id === value.run_id);
    }
    case "SearchResult": {
      const value = input as Contracts["SearchResult"];
      return value.shortlist.every((job) => job.decision === "accept")
        && value.needs_review_list.every((job) => job.decision === "needs_review")
        && unique([...value.shortlist, ...value.needs_review_list, ...value.rejected_counterfactuals].map((job) => job.job_id))
        && value.used_mock_fallback === value.provenance.used_mock_fallback
        && value.usage_complete === (value.total_tokens !== null)
        && value.usage_complete === (value.estimated_cost_usd !== null);
    }
    case "JobAssessment": {
      const job = input as Contracts["SearchResult"]["shortlist"][number];
      return unique(job.constraint_checks.map((check) => check.field))
        && (job.decision !== "accept" || job.constraint_checks.every((check) => check.result === "pass"))
        && job.constraint_checks.every((check) => check.source_excerpt_ids.every((id) => id.startsWith(`${job.job_id}_ex_`)))
        && job.supported_matches.every((match) => match.job_excerpt_ids.every((id) => id.startsWith(`${job.job_id}_ex_`)));
    }
    case "RejectedJob": {
      const job = input as Contracts["SearchResult"]["rejected_counterfactuals"][number];
      return job.failed_constraints.every((check) => check.result === "fail"
        && check.source_excerpt_ids.every((id) => id.startsWith(`${job.job_id}_ex_`)));
    }
    case "EvidenceSnapshot": {
      const value = input as Contracts["EvidenceSnapshot"];
      const refs = new Set(Object.keys(value.candidate_evidence));
      for (const [key, job] of Object.entries(value.jobs)) {
        if (key !== job.job_id || !unique(job.constraint_checks.map((check) => check.field))
          || job.constraint_checks.some((check) => check.source_excerpt_ids.some((id) => !Object.hasOwn(job.excerpts, id)))) return false;
        for (const id of Object.keys(job.excerpts)) {
          if (!id.startsWith(`${key}_ex_`)) return false;
          refs.add(id);
        }
      }
      return Object.entries(value.candidate_evidence).every(([key, item]) => key === item.evidence_id && item.profile_id === value.profile_id)
        && unique(value.unavailable_references.map((ref) => ref.reference_id))
        && value.unavailable_references.every((ref) => !refs.has(ref.reference_id));
    }
    default: return true;
  }
}

export function isDto<K extends Contract>(name: K, value: unknown): value is Contracts[K] {
  return matches(artifact.contracts[name], value);
}

export class BodyLimitError extends Error {}

export async function readBytes(stream: ReadableStream<Uint8Array> | null, max: number, signal: AbortSignal) {
  if (!stream) return new Uint8Array(0);
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let count = 0;
  const abort = () => { void reader.cancel().catch(() => undefined); };
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", abort, { once: true });
    while (true) {
      const part = await reader.read();
      signal.throwIfAborted();
      if (part.done) break;
      count += part.value.byteLength;
      if (count > max) {
        abort();
        throw new BodyLimitError();
      }
      chunks.push(part.value);
    }
    const bytes = new Uint8Array(count);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } finally {
    signal.removeEventListener("abort", abort);
    reader.releaseLock();
  }
}

export function jsonBytes(bytes: Uint8Array) {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown;
}
