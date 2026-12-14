import { api } from "@/lib/api/client";
import type { ConfirmInput } from "@/lib/api/generated/web-contract";
import { isDto } from "@/lib/api/schemas";
import type { PreferenceDraft } from "./editor";

export function confirmProfile(profileId: string, key: string, draft: PreferenceDraft, evidence: Pick<ConfirmInput, "confirmed_evidence_ids" | "self_reported_skills">) {
  const body = { hard_constraints: draft.hard, soft_preferences: draft.soft, ...evidence };
  if (!isDto("ConfirmInput", body)) throw new Error("Review the profile requirements before confirming.");
  return api.call("POST /profiles/{profile_id}/confirm", {
    params: { profile_id: profileId }, key,
    body,
  });
}

export function savePreferences(profileId: string, key: string, draft: PreferenceDraft, expectedVersion: number, reason: string) {
  const body = { expected_version: expectedVersion, reason, hard_constraints: draft.hard, soft_preferences: draft.soft };
  if (!isDto("PreferencePatch", body)) throw new Error("Review the preference changes before saving.");
  return api.call("PATCH /profiles/{profile_id}/preferences", {
    params: { profile_id: profileId }, key,
    body,
  });
}

export async function refreshPreferences(profileId: string) {
  const profile = await api.call("GET /profiles/{profile_id}", { params: { profile_id: profileId } });
  if (!profile.preferences) throw new Error("Preferences unavailable");
  return profile.preferences;
}
