import type { Code, ErrorResponse } from "./generated/web-contract";
import { errorStatuses, identifier, isDto, messages, record } from "./schemas";

export const safeId = (value: unknown): value is string => typeof value === "string" && identifier.test(value);

export function safeError(code: Code, request_id: string): ErrorResponse {
  return { request_id, error: { code, message: messages[code], field_errors: {} } };
}

function fallbackCode(status: number): Code {
  switch (status) {
    case 401: return "session_required";
    case 403: return "service_forbidden";
    case 404: return "not_found";
    case 409: return "not_ready";
    case 410: return "session_expired";
    case 413: return "upload_too_large";
    case 415: return "unsupported_media_type";
    case 422: return "invalid_request";
    case 503: return "execution_disabled";
    case 504: return "deadline_exceeded";
    default: return "internal_error";
  }
}

export function normalizeError(value: unknown, status: number, requestId: string): ErrorResponse {
  if (!record(value) || !record(value.error)) return safeError(fallbackCode(status), requestId);
  const code = value.error.code;
  const id = safeId(value.request_id) ? value.request_id : requestId;
  if (typeof code !== "string" || !Object.hasOwn(messages, code)) return safeError(fallbackCode(status), id);
  const known = code as Code;
  // Never serialize dynamic messages, even when an error code is recognized.
  const candidate = { ...value, request_id: id, error: { ...value.error, message: messages[known] } };
  if (!isDto("ErrorResponse", candidate) || errorStatuses[known] !== status) return safeError(fallbackCode(status), id);
  const retry = candidate.retry_after_seconds != null;
  if ((candidate.current_preference_version != null) !== (known === "version_conflict")
    || (candidate.current_profile_version != null) !== (known === "profile_version_conflict")
    || (["queue_full", "quota_exceeded", "operation_pending"].includes(known) && !retry)
    || (retry && !["queue_full", "quota_exceeded", "operation_pending", "provider_unavailable"].includes(known))
    || (["operation_pending", "extraction_indeterminate"].includes(known) && candidate.operation_id == null)) {
    return safeError(fallbackCode(status), id);
  }
  return candidate;
}

export class ApiError extends Error {
  constructor(readonly status: number, readonly details: ErrorResponse) {
    super(details.error.message);
    this.name = "ApiError";
  }
  get code() { return this.details.error.code; }
}
