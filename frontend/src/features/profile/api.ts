import { api } from "@/lib/api/client";
import type { DraftInput } from "./profile";

export async function createProfileDraft(input: DraftInput) {
  if (input.mode === "sample") {
    return api.call("POST /profiles/sample", { key: input.key, body: { sample_id: "demo_student_v1" } });
  }
  if (input.mode === "text") {
    return api.call("POST /profiles", { key: input.key, body: { name: input.name, raw_text: input.text } });
  }
  const body = new FormData();
  body.set("name", input.name);
  body.set("file", input.file);
  return api.call("POST /profiles", { key: input.key, body });
}

export function readProfilePreview(profileId: string) {
  return api.call("GET /profiles/{profile_id}/extraction", { params: { profile_id: profileId } });
}
