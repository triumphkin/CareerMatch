/* Generated from the planned F01 contract. Do not edit.
 * Source SHA-256: a8d930c13c4d16d54a08820e59ffeed8a8323d91b1aeb03c843ab35f9a00bead
 * Types do not validate runtime payloads or prove route implementation.
 */

export type Available = boolean;
export type ReasonCode =
  ("in_development" | "not_configured" | "not_ready" | "disabled" | "capacity" | "quota" | "not_recorded") | null;
export type ContractVersion = 1;
export type AdmissionReady = boolean;
export type DeadlineReady = boolean;
export type DeletionReady = boolean;
export type IdempotencyReady = boolean;
export type RemoteEligibilityScope = "india";
/**
 * @minItems 2
 * @maxItems 2
 */
export type Sources = [SourceAvailability, SourceAvailability];
export type Available1 = boolean;
export type ReasonCode1 =
  ("in_development" | "not_configured" | "not_ready" | "disabled" | "capacity" | "quota" | "not_recorded") | null;
export type SourceMode = "synthetic" | "live_listings";
/**
 * @minItems 1
 * @maxItems 10
 */
export type SupportedCities =
  | [
      | "Bengaluru"
      | "Delhi"
      | "Hyderabad"
      | "Pune"
      | "Mumbai"
      | "Chennai"
      | "San Francisco"
      | "New York"
      | "Toronto"
      | "Vancouver",
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ];
/**
 * @minItems 1
 * @maxItems 3
 */
export type SupportedVariants =
  | ["retrieval_only" | "single_agent" | "multi_agent"]
  | ["retrieval_only" | "single_agent" | "multi_agent", "retrieval_only" | "single_agent" | "multi_agent"]
  | [
      "retrieval_only" | "single_agent" | "multi_agent",
      "retrieval_only" | "single_agent" | "multi_agent",
      "retrieval_only" | "single_agent" | "multi_agent",
    ];
/**
 * @minItems 1
 * @maxItems 3
 */
export type SupportedWorkModes =
  | ["remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"];
/**
 * @minItems 1
 * @maxItems 1
 */
export type AcceptedMediaTypes = ["application/pdf"];
export type MaxNameChars = 200;
export type MaxPdfBytes = 3145728;
export type MaxRequestBytes = 3670016;
export type MaxTextChars = 100000;
export type ConfirmedEvidenceIds = string[] | null;
/**
 * @maxItems 10
 */
export type AllowedCities =
  | []
  | [
      | "Bengaluru"
      | "Delhi"
      | "Hyderabad"
      | "Pune"
      | "Mumbai"
      | "Chennai"
      | "San Francisco"
      | "New York"
      | "Toronto"
      | "Vancouver",
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ];
/**
 * @minItems 1
 * @maxItems 3
 */
export type AllowedWorkModes =
  | ["remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"];
export type ExcludeCompletedDegreeRequired = boolean;
/**
 * @maxItems 50
 */
export type ExcludedKeywords = string[];
export type MaxRequiredYoe = number;
export type RequireIndiaRemoteIfRemote = boolean;
export type RequireStudentEligible = boolean;
export type Skill = string;
export type Statement = string;
/**
 * @maxItems 50
 */
export type SelfReportedSkills = UserStatement[];
export type PreferStartup = boolean;
/**
 * @maxItems 50
 */
export type PreferredSkills = string[];
/**
 * @maxItems 50
 */
export type TargetRoles = string[];
export type DeletedAt = string | null;
export type ExpiresAt = string;
export type PollAfterMs = number | null;
export type RequestedAt = string;
export type Status = "pending" | "deleted";
export type WorkDrained = boolean;
export type ReceiptToken = string;
export type CurrentPreferenceVersion = number | null;
export type CurrentProfileVersion = number | null;
export type Code =
  | "invalid_request"
  | "unsupported_media_type"
  | "upload_too_large"
  | "not_found"
  | "session_required"
  | "session_expired"
  | "session_revoked"
  | "service_forbidden"
  | "not_ready"
  | "version_conflict"
  | "profile_version_conflict"
  | "already_confirmed"
  | "idempotency_conflict"
  | "operation_pending"
  | "extraction_indeterminate"
  | "queue_full"
  | "quota_exceeded"
  | "execution_disabled"
  | "provider_unavailable"
  | "extraction_failed"
  | "deadline_exceeded"
  | "worker_interrupted"
  | "internal_error";
export type Message = string;
export type OperationId = string | null;
export type RequestId = string;
export type RetryAfterSeconds = number | null;
export type ClaimReviewComplete = boolean;
export type Complete = boolean;
export type CompletedAttempts = number;
export type ConfigurationSha256 = string | null;
export type ContractVersion1 = 1;
export type DatasetSha256 = string;
export type EligibleForFinalReport = boolean;
export type ExecutionDatasetSha256 = string;
export type ExpectedSearches = number;
export type FailedAttempts = number;
export type GeneratedAt = string;
export type GoldHumanReviewComplete = boolean;
export type HeldOutAttempts = number;
export type IsLiveRun = true;
export type Denominator = number | null;
export type MissingReason = ("no_coverage" | "pending_review" | "incomplete_usage") | null;
export type Numerator = number | null;
export type SampleSize = number;
export type Unit = "ratio" | "milliseconds" | "tokens" | "usd";
export type Value = number | null;
/**
 * @minItems 1
 * @maxItems 3
 */
export type ModelIds = [string] | [string, string] | [string, string, string];
export type PartialAttempts = number;
export type RecordedAttempts = number;
export type SourceSha256 = string;
export type UsageComplete = boolean;
export type UsedMockFallback = false;
export type AfterSeq = number;
export type Attempt = number;
export type ContractVersion2 = 1;
export type DurationMs = number;
export type Kind =
  | "task_queued"
  | "task_started"
  | "stage_started"
  | "stage_completed"
  | "correction_requested"
  | "task_completed"
  | "task_partial"
  | "task_failed"
  | "task_timed_out"
  | "task_cancelled";
export type OccurredAt = string;
export type RunId = string;
export type Seq = number;
export type Stage = "queued" | "discovery" | "retrieval" | "hydration" | "matching" | "verification" | "finalizing";
export type CandidateCount = number | null;
export type CorrectionCount = number | null;
export type Field =
  "listing_status" | "work_mode_and_location" | "student_eligibility" | "experience_limit" | "internal_consistency";
export type JobId = string;
export type Result = "pass" | "fail" | "unknown";
/**
 * @maxItems 50
 */
export type GateOutcomes = GateOutcome[];
export type ModelCalls = number | null;
export type ReasonCode2 =
  | (
      | "no_candidates"
      | "constraints_failed"
      | "needs_review"
      | "correction_required"
      | "provider_unavailable"
      | "deadline_exceeded"
      | "worker_interrupted"
      | "user_cancelled"
      | "session_deleted"
    )
  | null;
export type UsageComplete1 = boolean | null;
export type TaskId = string;
/**
 * @maxItems 100
 */
export type Events = ProgressEvent[];
export type HasMore = boolean;
export type NextAfterSeq = number;
export type TaskId1 = string;
export type CandidateContentSha256 = string;
export type EvidenceId = string;
export type ProfileId = string;
export type Skill1 = string;
export type SourceExcerpt = string;
export type SourceId = string;
export type SourceType = "resume_statement" | "user_statement" | "artifact_excerpt" | "not_established";
export type VerificationStatus = "project_backed" | "resume_claimed" | "self_reported";
export type CapturedAt = string;
export type CorpusSha256 = string;
export type CapturedAt1 = string;
export type Company = string;
/**
 * @minItems 5
 * @maxItems 5
 */
export type ConstraintChecks = [ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck];
export type Field1 =
  "listing_status" | "work_mode_and_location" | "student_eligibility" | "experience_limit" | "internal_consistency";
export type Reason = string;
export type Result1 = "pass" | "fail" | "unknown";
/**
 * @maxItems 100
 */
export type SourceExcerptIds = string[];
export type ContentSha256 = string;
export type JobId1 = string;
export type NormCities = (
  | "Bengaluru"
  | "Delhi"
  | "Hyderabad"
  | "Pune"
  | "Mumbai"
  | "Chennai"
  | "San Francisco"
  | "New York"
  | "Toronto"
  | "Vancouver"
)[];
export type NormDegreeCompletedRequired = boolean | null;
export type NormMinYoe = number | null;
export type NormRemoteRegion = "india_eligible" | "global_remote" | "non_india_restricted" | "unknown";
export type NormStudentEligible = boolean | null;
export type NormWorkMode = "remote" | "hybrid" | "onsite" | "unknown";
export type SourceStatus = "active" | "closed";
export type SourceUrl = string;
export type Title = string;
export type PreferenceVersion = number;
export type ProfileId1 = string;
export type ProfileVersion = number;
export type ExecutionMode = "illustrative" | "recorded_real" | "fresh_real";
/**
 * @maxItems 3
 */
export type ModelIds1 = [] | [string] | [string, string] | [string, string, string];
export type RecordedAt = string | null;
export type RecordingId = string | null;
export type SourceMode1 = "synthetic" | "live_listings";
export type UsedMockFallback1 = boolean;
export type RunId1 = string;
export type ReasonCode3 = "not_in_snapshot" | "source_unavailable" | "redacted";
export type ReferenceId = string;
/**
 * @maxItems 500
 */
export type UnavailableReferences = UnavailableReference[];
export type OperationId1 = string;
export type PollAfterMs1 = number | null;
export type ProfileId2 = string | null;
export type RetryAllowed = false;
export type Status1 = "pending" | "succeeded" | "failed" | "indeterminate";
export type Available2 = boolean;
export type Origin = "pasted_text" | "pdf_text" | "vision_transcription" | "fictional_sample" | "unavailable";
export type ProfileId3 = string;
export type ProfileVersion1 = number;
export type Text = string | null;
export type Truncated = boolean;
export type JobId2 = string;
export type Relevance = "relevant" | "not_relevant";
export type RunId2 = string;
export type FeedbackId = string;
export type JobId3 = string;
export type Relevance1 = "relevant" | "not_relevant";
export type RunId3 = string;
export type ExpectedVersion = number;
export type AllowedCities1 =
  | []
  | [
      | "Bengaluru"
      | "Delhi"
      | "Hyderabad"
      | "Pune"
      | "Mumbai"
      | "Chennai"
      | "San Francisco"
      | "New York"
      | "Toronto"
      | "Vancouver",
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | [
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
      (
        | "Bengaluru"
        | "Delhi"
        | "Hyderabad"
        | "Pune"
        | "Mumbai"
        | "Chennai"
        | "San Francisco"
        | "New York"
        | "Toronto"
        | "Vancouver"
      ),
    ]
  | null;
export type AllowedWorkModes1 =
  | ["remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"]
  | ["remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite", "remote" | "hybrid" | "onsite"]
  | null;
export type ExcludeCompletedDegreeRequired1 = boolean | null;
export type ExcludedKeywords1 = string[] | null;
export type MaxRequiredYoe1 = number | null;
export type RequireIndiaRemoteIfRemote1 = boolean | null;
export type RequireStudentEligible1 = boolean | null;
export type Reason1 = string;
export type PreferStartup1 = boolean | null;
export type PreferredSkills1 = string[] | null;
export type TargetRoles1 = string[] | null;
export type ProfileId4 = string;
export type UpdatedAt = string;
export type Version = number;
export type File = string;
export type Name = string;
export type Name1 = string;
export type RawText = string;
/**
 * @maxItems 500
 */
export type Evidence = EvidenceRecord[];
export type ExtractionOperationId = string | null;
export type IsConfirmed = boolean;
export type Name2 = string;
export type Origin1 = "personal" | "sample";
export type ProfileId5 = string;
export type ProfileVersion2 = number;
export type ApprovedForPublication = true;
export type ContainsPersonalData = false;
/**
 * @maxItems 100
 */
export type Events1 = ProgressEvent[];
export type CreatedAt = string;
export type EstimatedCostUsd = number | null;
export type LatencyMs = number;
/**
 * @maxItems 10
 */
export type NeedsReviewList =
  | []
  | [JobAssessment]
  | [JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment]
  | [
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
    ]
  | [
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
    ]
  | [
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
      JobAssessment,
    ];
export type CapturedAt2 = string;
export type Company1 = string;
/**
 * @minItems 5
 * @maxItems 5
 */
export type ConstraintChecks1 = [ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck];
export type Decision = "accept" | "needs_review" | "reject" | "revise";
/**
 * @maxItems 100
 */
export type Gaps = string[];
export type InternalRankScore = number;
export type JobId4 = string;
export type SourceUrl1 = string;
/**
 * @minItems 1
 * @maxItems 500
 */
export type CandidateEvidenceIds = [string, ...string[]];
export type Explanation = string;
export type IsSelfReportedOnly = boolean;
/**
 * @minItems 1
 * @maxItems 100
 */
export type JobExcerptIds = [string, ...string[]];
export type Requirement = string;
/**
 * @maxItems 100
 */
export type SupportedMatches = SupportedMatch[];
export type Title1 = string;
/**
 * @maxItems 100
 */
export type Unknowns = string[];
export type PreferenceVersion1 = number;
export type ProfileId6 = string;
export type ProfileVersion3 = number;
export type Query = string;
/**
 * @maxItems 10
 */
export type RejectedCounterfactuals =
  | []
  | [RejectedJob]
  | [RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob]
  | [RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob, RejectedJob]
  | [
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
    ]
  | [
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
      RejectedJob,
    ];
export type Company2 = string;
/**
 * @minItems 1
 * @maxItems 5
 */
export type FailedConstraints =
  | [ConstraintCheck]
  | [ConstraintCheck, ConstraintCheck]
  | [ConstraintCheck, ConstraintCheck, ConstraintCheck]
  | [ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck]
  | [ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck, ConstraintCheck];
export type JobId5 = string;
export type RejectionSummary = string;
export type SimilarityScore = number;
export type Title2 = string;
export type RunId4 = string;
/**
 * @maxItems 5
 */
export type Shortlist =
  | []
  | [JobAssessment]
  | [JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment]
  | [JobAssessment, JobAssessment, JobAssessment, JobAssessment, JobAssessment];
export type Status2 = "completed" | "partial" | "failed";
export type SystemVariant = "retrieval_only" | "single_agent" | "multi_agent";
export type TaskId2 = string;
export type TotalTokens = number | null;
export type UsageComplete2 = boolean;
export type UsedMockFallback2 = boolean;
export type ScenarioSlug = string;
export type Title3 = string;
export type SampleId = "demo_student_v1";
export type ActiveStage =
  ("queued" | "discovery" | "retrieval" | "hydration" | "matching" | "verification" | "finalizing") | null;
export type CancellationRequested = boolean;
export type CreatedAt1 = string;
export type FinishedAt = string | null;
export type LastEventSeq = number;
export type LegacyStatus = "running" | "completed" | "partial" | "failed";
export type PollAfterMs2 = number | null;
export type PreferenceVersion2 = number;
export type ProfileId7 = string;
export type ProfileVersion4 = number;
export type RunId5 = string;
export type StartedAt = string | null;
export type Status3 =
  "queued" | "running" | "cancelling" | "completed" | "partial" | "failed" | "timed_out" | "cancelled";
export type TaskId3 = string;
export type ExpectedPreferenceVersion = number;
export type ExpectedProfileVersion = number;
export type ProfileId8 = string;
export type SourceMode2 = "synthetic";
export type SystemVariant1 = "retrieval_only" | "single_agent" | "multi_agent";
export type TimeoutSeconds = number;
export type UserQuery = string;
export type ActiveProfileId = string | null;
export type ActiveTaskId = string | null;
export type CreatedAt2 = string;
export type ExpiresAt1 = string;
export type SelectedRunId = string | null;
export type SessionId = string;
export type SessionToken = string;
export type RunId6 = string;
export type TaskId4 = string;

export interface PlannedWebContracts {
  Capabilities: Capabilities;
  ConfirmInput: ConfirmInput;
  DeletionReceipt: DeletionReceipt;
  DeletionStatus: DeletionStatus;
  ErrorResponse: ErrorResponse;
  EvaluationSnapshot: EvaluationSnapshot;
  EventPage: EventPage;
  EvidenceSnapshot: EvidenceSnapshot;
  ExtractionOperation: ExtractionOperation;
  ExtractionPreview: ExtractionPreview;
  FeedbackInput: FeedbackInput;
  FeedbackResponse: FeedbackResponse;
  PreferencePatch: PreferencePatch;
  PreferenceState: PreferenceState;
  ProfilePDFInput: ProfilePDFInput;
  ProfileTextInput: ProfileTextInput;
  ProfileView: ProfileView;
  ProgressEvent: ProgressEvent;
  Replay: Replay;
  SampleProfileInput: SampleProfileInput;
  SearchResult: SearchResult;
  SearchTask: SearchTask;
  SearchTaskInput: SearchTaskInput;
  SessionCreated: SessionCreated;
  SessionView: SessionView;
  TraceResponse: TraceResponse;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "Capabilities".
 */
export interface Capabilities {
  budget: Availability;
  contract_version?: ContractVersion;
  extraction_readiness: ExtractionReadiness;
  fresh_execution: Availability;
  fresh_extraction: Availability;
  provider: Availability;
  queue: Availability;
  remote_eligibility_scope: RemoteEligibilityScope;
  replay: Availability;
  sample: Availability;
  sources: Sources;
  supported_cities: SupportedCities;
  supported_variants: SupportedVariants;
  supported_work_modes: SupportedWorkModes;
  upload_limits: UploadLimits;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "Availability".
 */
export interface Availability {
  available: Available;
  reason_code: ReasonCode;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ExtractionReadiness".
 */
export interface ExtractionReadiness {
  admission_ready: AdmissionReady;
  deadline_ready: DeadlineReady;
  deletion_ready: DeletionReady;
  idempotency_ready: IdempotencyReady;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SourceAvailability".
 */
export interface SourceAvailability {
  available: Available1;
  reason_code: ReasonCode1;
  source_mode: SourceMode;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "UploadLimits".
 */
export interface UploadLimits {
  accepted_media_types: AcceptedMediaTypes;
  max_name_chars?: MaxNameChars;
  max_pdf_bytes?: MaxPdfBytes;
  max_request_bytes?: MaxRequestBytes;
  max_text_chars?: MaxTextChars;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ConfirmInput".
 */
export interface ConfirmInput {
  confirmed_evidence_ids?: ConfirmedEvidenceIds;
  hard_constraints: HardConstraints;
  self_reported_skills?: SelfReportedSkills;
  soft_preferences: SoftPreferences;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "HardConstraints".
 */
export interface HardConstraints {
  allowed_cities: AllowedCities;
  allowed_work_modes: AllowedWorkModes;
  exclude_completed_degree_required?: ExcludeCompletedDegreeRequired;
  excluded_keywords?: ExcludedKeywords;
  max_required_yoe?: MaxRequiredYoe;
  require_india_remote_if_remote?: RequireIndiaRemoteIfRemote;
  require_student_eligible?: RequireStudentEligible;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "UserStatement".
 */
export interface UserStatement {
  skill: Skill;
  statement: Statement;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SoftPreferences".
 */
export interface SoftPreferences {
  prefer_startup?: PreferStartup;
  preferred_skills: PreferredSkills;
  target_roles: TargetRoles;
}
/**
 * Receipt only authorizes deletion-status reads, never session/resource access.
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "DeletionReceipt".
 */
export interface DeletionReceipt {
  deletion: DeletionStatus;
  receipt_token: ReceiptToken;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "DeletionStatus".
 */
export interface DeletionStatus {
  deleted_at: DeletedAt;
  expires_at: ExpiresAt;
  poll_after_ms: PollAfterMs;
  requested_at: RequestedAt;
  status: Status;
  work_drained: WorkDrained;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ErrorResponse".
 */
export interface ErrorResponse {
  current_preference_version?: CurrentPreferenceVersion;
  current_profile_version?: CurrentProfileVersion;
  error: SafeError;
  operation_id?: OperationId;
  request_id: RequestId;
  retry_after_seconds?: RetryAfterSeconds;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SafeError".
 */
export interface SafeError {
  code: Code;
  field_errors?: FieldErrors;
  message: Message;
}
export interface FieldErrors {
  /**
   * @minItems 1
   * @maxItems 5
   */
  [k: string]:
    | ["required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict"]
    | [
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
      ]
    | [
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
      ]
    | [
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
      ]
    | [
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
        "required" | "invalid" | "too_long" | "too_large" | "unsupported" | "duplicate" | "conflict",
      ];
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "EvaluationSnapshot".
 */
export interface EvaluationSnapshot {
  claim_review_complete: ClaimReviewComplete;
  complete: Complete;
  completed_attempts: CompletedAttempts;
  configuration_sha256: ConfigurationSha256;
  contract_version?: ContractVersion1;
  dataset_sha256: DatasetSha256;
  eligible_for_final_report: EligibleForFinalReport;
  execution_dataset_sha256: ExecutionDatasetSha256;
  expected_searches: ExpectedSearches;
  failed_attempts: FailedAttempts;
  generated_at: GeneratedAt;
  gold_human_review_complete: GoldHumanReviewComplete;
  held_out_attempts: HeldOutAttempts;
  is_live_run: IsLiveRun;
  metrics: Metrics;
  model_ids: ModelIds;
  partial_attempts: PartialAttempts;
  recorded_attempts: RecordedAttempts;
  source_sha256: SourceSha256;
  usage_complete: UsageComplete;
  used_mock_fallback: UsedMockFallback;
}
export interface Metrics {
  [k: string]: {
    [k: string]: Metric;
  };
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "Metric".
 */
export interface Metric {
  denominator: Denominator;
  missing_reason: MissingReason;
  numerator: Numerator;
  sample_size: SampleSize;
  unit: Unit;
  value: Value;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "EventPage".
 */
export interface EventPage {
  after_seq: AfterSeq;
  events: Events;
  has_more: HasMore;
  next_after_seq: NextAfterSeq;
  task_id: TaskId1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ProgressEvent".
 */
export interface ProgressEvent {
  attempt: Attempt;
  contract_version?: ContractVersion2;
  duration_ms: DurationMs;
  kind: Kind;
  occurred_at: OccurredAt;
  run_id: RunId;
  seq: Seq;
  stage: Stage;
  summary: EventSummary;
  task_id: TaskId;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "EventSummary".
 */
export interface EventSummary {
  candidate_count?: CandidateCount;
  correction_count?: CorrectionCount;
  gate_outcomes?: GateOutcomes;
  model_calls?: ModelCalls;
  reason_code?: ReasonCode2;
  usage_complete?: UsageComplete1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "GateOutcome".
 */
export interface GateOutcome {
  field: Field;
  job_id: JobId;
  result: Result;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "EvidenceSnapshot".
 */
export interface EvidenceSnapshot {
  candidate_content_sha256: CandidateContentSha256;
  candidate_evidence: CandidateEvidence;
  captured_at: CapturedAt;
  corpus_sha256: CorpusSha256;
  jobs: Jobs;
  preference_version: PreferenceVersion;
  profile_id: ProfileId1;
  profile_version: ProfileVersion;
  provenance: Provenance;
  run_id: RunId1;
  unavailable_references: UnavailableReferences;
}
export interface CandidateEvidence {
  [k: string]: EvidenceRecord;
}
/**
 * This interface was referenced by `CandidateEvidence`'s JSON-Schema definition
 * via the `patternProperty` "^ev_[A-Za-z0-9]+(?:_[0-9]{3,})?$".
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "EvidenceRecord".
 */
export interface EvidenceRecord {
  evidence_id: EvidenceId;
  profile_id: ProfileId;
  skill: Skill1;
  source_excerpt: SourceExcerpt;
  source_id: SourceId;
  source_type: SourceType;
  verification_status: VerificationStatus;
}
export interface Jobs {
  [k: string]: JobSource;
}
/**
 * This interface was referenced by `Jobs`'s JSON-Schema definition
 * via the `patternProperty` "^job_(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})$".
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "JobSource".
 */
export interface JobSource {
  captured_at: CapturedAt1;
  company: Company;
  constraint_checks: ConstraintChecks;
  content_sha256: ContentSha256;
  excerpts: Excerpts;
  job_id: JobId1;
  norm_cities: NormCities;
  norm_degree_completed_required: NormDegreeCompletedRequired;
  norm_min_yoe: NormMinYoe;
  norm_remote_region: NormRemoteRegion;
  norm_student_eligible: NormStudentEligible;
  norm_work_mode: NormWorkMode;
  source_status: SourceStatus;
  source_url: SourceUrl;
  title: Title;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ConstraintCheck".
 */
export interface ConstraintCheck {
  field: Field1;
  reason: Reason;
  result: Result1;
  source_excerpt_ids: SourceExcerptIds;
}
export interface Excerpts {
  /**
   * This interface was referenced by `Excerpts`'s JSON-Schema definition
   * via the `patternProperty` "^job_(?:00[1-9]|0[1-9][0-9]|[1-9][0-9]{2,})_ex_(?:0[1-9]|[1-9][0-9]+)$".
   */
  [k: string]: string;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "Provenance".
 */
export interface Provenance {
  execution_mode: ExecutionMode;
  model_ids: ModelIds1;
  recorded_at: RecordedAt;
  recording_id: RecordingId;
  source_mode: SourceMode1;
  used_mock_fallback: UsedMockFallback1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "UnavailableReference".
 */
export interface UnavailableReference {
  reason_code: ReasonCode3;
  reference_id: ReferenceId;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ExtractionOperation".
 */
export interface ExtractionOperation {
  error: SafeError | null;
  operation_id: OperationId1;
  poll_after_ms: PollAfterMs1;
  profile_id: ProfileId2;
  retry_allowed?: RetryAllowed;
  status: Status1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ExtractionPreview".
 */
export interface ExtractionPreview {
  available: Available2;
  origin: Origin;
  profile_id: ProfileId3;
  profile_version: ProfileVersion1;
  text: Text;
  truncated: Truncated;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "FeedbackInput".
 */
export interface FeedbackInput {
  job_id: JobId2;
  relevance: Relevance;
  run_id: RunId2;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "FeedbackResponse".
 */
export interface FeedbackResponse {
  feedback_id: FeedbackId;
  job_id: JobId3;
  relevance: Relevance1;
  run_id: RunId3;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "PreferencePatch".
 */
export interface PreferencePatch {
  expected_version: ExpectedVersion;
  hard_constraints?: HardPatch | null;
  reason: Reason1;
  soft_preferences?: SoftPatch | null;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "HardPatch".
 */
export interface HardPatch {
  allowed_cities?: AllowedCities1;
  allowed_work_modes?: AllowedWorkModes1;
  exclude_completed_degree_required?: ExcludeCompletedDegreeRequired1;
  excluded_keywords?: ExcludedKeywords1;
  max_required_yoe?: MaxRequiredYoe1;
  require_india_remote_if_remote?: RequireIndiaRemoteIfRemote1;
  require_student_eligible?: RequireStudentEligible1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SoftPatch".
 */
export interface SoftPatch {
  prefer_startup?: PreferStartup1;
  preferred_skills?: PreferredSkills1;
  target_roles?: TargetRoles1;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "PreferenceState".
 */
export interface PreferenceState {
  hard_constraints: HardConstraints;
  profile_id: ProfileId4;
  soft_preferences: SoftPreferences;
  updated_at: UpdatedAt;
  version: Version;
}
/**
 * Multipart schema only; file bytes are validated by the future upload handler.
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ProfilePDFInput".
 */
export interface ProfilePDFInput {
  file: File;
  name: Name;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ProfileTextInput".
 */
export interface ProfileTextInput {
  name: Name1;
  raw_text: RawText;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "ProfileView".
 */
export interface ProfileView {
  evidence: Evidence;
  extraction_operation_id: ExtractionOperationId;
  is_confirmed: IsConfirmed;
  name: Name2;
  origin: Origin1;
  preferences: PreferenceState | null;
  profile_id: ProfileId5;
  profile_version: ProfileVersion2;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "Replay".
 */
export interface Replay {
  approved_for_publication: ApprovedForPublication;
  contains_personal_data: ContainsPersonalData;
  events: Events1;
  evidence: EvidenceSnapshot;
  result: SearchResult;
  scenario_slug: ScenarioSlug;
  title: Title3;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SearchResult".
 */
export interface SearchResult {
  created_at: CreatedAt;
  estimated_cost_usd: EstimatedCostUsd;
  latency_ms: LatencyMs;
  needs_review_list: NeedsReviewList;
  preference_version: PreferenceVersion1;
  profile_id: ProfileId6;
  profile_version: ProfileVersion3;
  provenance: Provenance;
  query: Query;
  rejected_counterfactuals: RejectedCounterfactuals;
  run_id: RunId4;
  shortlist: Shortlist;
  status: Status2;
  system_variant: SystemVariant;
  task_id: TaskId2;
  total_tokens: TotalTokens;
  usage_complete: UsageComplete2;
  used_mock_fallback: UsedMockFallback2;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "JobAssessment".
 */
export interface JobAssessment {
  captured_at: CapturedAt2;
  company: Company1;
  constraint_checks: ConstraintChecks1;
  decision: Decision;
  gaps: Gaps;
  internal_rank_score?: InternalRankScore;
  job_id: JobId4;
  source_url: SourceUrl1;
  supported_matches: SupportedMatches;
  title: Title1;
  unknowns: Unknowns;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SupportedMatch".
 */
export interface SupportedMatch {
  candidate_evidence_ids: CandidateEvidenceIds;
  explanation: Explanation;
  is_self_reported_only?: IsSelfReportedOnly;
  job_excerpt_ids: JobExcerptIds;
  requirement: Requirement;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "RejectedJob".
 */
export interface RejectedJob {
  company: Company2;
  failed_constraints: FailedConstraints;
  job_id: JobId5;
  rejection_summary: RejectionSummary;
  similarity_score: SimilarityScore;
  title: Title2;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SampleProfileInput".
 */
export interface SampleProfileInput {
  sample_id: SampleId;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SearchTask".
 */
export interface SearchTask {
  active_stage: ActiveStage;
  cancellation_requested: CancellationRequested;
  created_at: CreatedAt1;
  error: SafeError | null;
  finished_at: FinishedAt;
  last_event_seq: LastEventSeq;
  legacy_status: LegacyStatus;
  poll_after_ms: PollAfterMs2;
  preference_version: PreferenceVersion2;
  profile_id: ProfileId7;
  profile_version: ProfileVersion4;
  provenance: Provenance;
  run_id: RunId5;
  started_at: StartedAt;
  status: Status3;
  task_id: TaskId3;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SearchTaskInput".
 */
export interface SearchTaskInput {
  expected_preference_version: ExpectedPreferenceVersion;
  expected_profile_version: ExpectedProfileVersion;
  profile_id: ProfileId8;
  source_mode: SourceMode2;
  system_variant: SystemVariant1;
  timeout_seconds?: TimeoutSeconds;
  user_query: UserQuery;
}
/**
 * Private Python-to-gateway response; strip token before browser response.
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SessionCreated".
 */
export interface SessionCreated {
  session: SessionView;
  session_token: SessionToken;
}
/**
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "SessionView".
 */
export interface SessionView {
  active_profile_id: ActiveProfileId;
  active_task_id: ActiveTaskId;
  created_at: CreatedAt2;
  expires_at: ExpiresAt1;
  selected_run_id: SelectedRunId;
  session_id: SessionId;
}
/**
 * Web-safe counters/events only; private excerpts have their own endpoint.
 *
 * This interface was referenced by `PlannedWebContracts`'s JSON-Schema
 * via the `definition` "TraceResponse".
 */
export interface TraceResponse {
  page: EventPage;
  run_id: RunId6;
  task_id: TaskId4;
}

export const gatewayRoutes = {
  "GET /capabilities": {
    "authority": "public",
    "request": null,
    "response": "Capabilities",
    "browserResponse": "Capabilities",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "POST /sessions": {
    "authority": "gateway",
    "request": null,
    "response": "SessionCreated",
    "browserResponse": "SessionView",
    "idempotent": false,
    "statuses": [
      201
    ]
  },
  "GET /session": {
    "authority": "session",
    "request": null,
    "response": "SessionView",
    "browserResponse": "SessionView",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "DELETE /session": {
    "authority": "session",
    "request": null,
    "response": "DeletionReceipt",
    "browserResponse": "DeletionStatus",
    "idempotent": true,
    "statuses": [
      200,
      202
    ]
  },
  "GET /session/deletion": {
    "authority": "deletion_receipt",
    "request": null,
    "response": "DeletionStatus",
    "browserResponse": "DeletionStatus",
    "idempotent": false,
    "statuses": [
      200,
      202
    ]
  },
  "POST /profiles": {
    "authority": "session",
    "request": "ProfileTextInput|ProfilePDFInput",
    "response": "ProfileView",
    "browserResponse": "ProfileView",
    "idempotent": true,
    "statuses": [
      201
    ]
  },
  "POST /profiles/sample": {
    "authority": "session",
    "request": "SampleProfileInput",
    "response": "ProfileView",
    "browserResponse": "ProfileView",
    "idempotent": true,
    "statuses": [
      201
    ]
  },
  "GET /profiles/{profile_id}": {
    "authority": "session",
    "request": null,
    "response": "ProfileView",
    "browserResponse": "ProfileView",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "GET /profiles/{profile_id}/extraction": {
    "authority": "session",
    "request": null,
    "response": "ExtractionPreview",
    "browserResponse": "ExtractionPreview",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "GET /profile-operations/{operation_id}": {
    "authority": "session",
    "request": null,
    "response": "ExtractionOperation",
    "browserResponse": "ExtractionOperation",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "POST /profiles/{profile_id}/confirm": {
    "authority": "session",
    "request": "ConfirmInput",
    "response": "ProfileView",
    "browserResponse": "ProfileView",
    "idempotent": true,
    "statuses": [
      200
    ]
  },
  "PATCH /profiles/{profile_id}/preferences": {
    "authority": "session",
    "request": "PreferencePatch",
    "response": "PreferenceState",
    "browserResponse": "PreferenceState",
    "idempotent": true,
    "statuses": [
      200
    ]
  },
  "POST /search-tasks": {
    "authority": "session",
    "request": "SearchTaskInput",
    "response": "SearchTask",
    "browserResponse": "SearchTask",
    "idempotent": true,
    "statuses": [
      202
    ]
  },
  "GET /search-tasks/{task_id}": {
    "authority": "session",
    "request": null,
    "response": "SearchTask",
    "browserResponse": "SearchTask",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "GET /search-tasks/{task_id}/events": {
    "authority": "session",
    "request": null,
    "response": "EventPage",
    "browserResponse": "EventPage",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "POST /search-tasks/{task_id}/cancel": {
    "authority": "session",
    "request": null,
    "response": "SearchTask",
    "browserResponse": "SearchTask",
    "idempotent": true,
    "statuses": [
      200,
      202
    ]
  },
  "GET /searches/{run_id}": {
    "authority": "session",
    "request": null,
    "response": "SearchResult",
    "browserResponse": "SearchResult",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "GET /searches/{run_id}/evidence": {
    "authority": "session",
    "request": null,
    "response": "EvidenceSnapshot",
    "browserResponse": "EvidenceSnapshot",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "GET /searches/{run_id}/trace": {
    "authority": "session",
    "request": null,
    "response": "TraceResponse",
    "browserResponse": "TraceResponse",
    "idempotent": false,
    "statuses": [
      200
    ]
  },
  "POST /feedback": {
    "authority": "session",
    "request": "FeedbackInput",
    "response": "FeedbackResponse",
    "browserResponse": "FeedbackResponse",
    "idempotent": true,
    "statuses": [
      201
    ]
  }
} as const;
