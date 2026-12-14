"use client";

import { useRef, useState } from "react";
import type { Capabilities, HardConstraints, PreferenceState, SoftPreferences } from "@/lib/api/generated/web-contract";

type Mode = HardConstraints["allowed_work_modes"][number];
type City = HardConstraints["allowed_cities"][number];
type DraftRequirements = Omit<HardConstraints, "allowed_work_modes" | "allowed_cities"> & {
  allowed_work_modes: Mode[];
  allowed_cities: City[];
};
export type PreferenceDraft = { hard: DraftRequirements; soft: SoftPreferences };

export function canonicalCity(value: string, supported: readonly string[]): string {
  const alias: Record<string, string> = { bangalore: "Bengaluru", bombay: "Mumbai", madras: "Chennai", "new delhi": "Delhi" };
  const trimmed = value.trim();
  const target = alias[trimmed.toLowerCase()] ?? trimmed;
  return supported.find((city) => city.toLowerCase() === target.toLowerCase()) ?? trimmed;
}

export function validatePreferences(draft: PreferenceDraft, capabilities: Capabilities): string | null {
  const { hard, soft } = draft;
  if (!hard.allowed_work_modes.length) return "Select at least one work mode.";
  if (hard.allowed_work_modes.some((mode) => !capabilities.supported_work_modes.includes(mode))) return "A work mode is unsupported.";
  if (hard.allowed_cities.some((city) => !capabilities.supported_cities.includes(city))) return "A location is unsupported. Remove or correct it.";
  if (hard.allowed_work_modes.some((mode) => mode !== "remote") && !hard.allowed_cities.length) return "Choose at least one office city for hybrid or onsite work.";
  if (hard.max_required_yoe === undefined || !Number.isFinite(hard.max_required_yoe) || hard.max_required_yoe < 0) return "Enter a nonnegative maximum experience.";
  for (const list of [hard.excluded_keywords ?? [], soft.target_roles, soft.preferred_skills]) {
    if (list.length > 50 || list.some((item) => !item.trim() || item.length > 200) || new Set(list.map((item) => item.trim().toLowerCase())).size !== list.length) return "Remove empty, repeated, or overly long entries.";
  }
  return null;
}

export function PreferenceEditor({ capabilities, initial, origin, saved, activeVersion, onConfirm, onSave, refresh, onDraftChange }: {
  capabilities: Capabilities;
  onDraftChange?: (draft: PreferenceDraft) => void;
  initial: PreferenceDraft;
  origin: "sample" | "personal";
  saved?: PreferenceState | null;
  activeVersion?: number | null;
  onConfirm: (draft: PreferenceDraft) => Promise<void>;
  onSave: (draft: PreferenceDraft, expectedVersion: number, reason: string) => Promise<PreferenceState>;
  refresh: () => Promise<PreferenceState>;
}) {
  const [draft, setDraft] = useState(() => structuredClone(initial));
  const [snapshot, setSnapshot] = useState(saved ?? null);
  const [latest, setLatest] = useState<PreferenceState | null>(null);
  const [reason, setReason] = useState("");
  const [experience, setExperience] = useState(String(initial.hard.max_required_yoe ?? ""));
  const [error, setError] = useState("");
  const lock = useRef(false);
  const [cityInput, setCityInput] = useState("");
  const [busy, setBusy] = useState(false);
  const hard = (patch: Partial<DraftRequirements>) => {
    const next = { ...draft, hard: { ...draft.hard, ...patch } };
    setDraft(next); onDraftChange?.(next);
  };
  const soft = (patch: Partial<SoftPreferences>) => {
    const next = { ...draft, soft: { ...draft.soft, ...patch } };
    setDraft(next); onDraftChange?.(next);
  };
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const issue = validatePreferences(draft, capabilities);
    if (issue) { setError(issue); return; }
    if (snapshot && !reason.trim()) { setError("Enter a reason for the change."); return; }
    lock.current = true; setBusy(true); setError("");
    try {
      if (snapshot) {
        const result = await onSave(structuredClone(draft), snapshot.version, reason);
        setSnapshot(result); setLatest(null);
      } else await onConfirm(structuredClone(draft));
    } catch (caught) {
      if (typeof caught === "object" && caught !== null && "code" in caught && caught.code === "version_conflict") {
        try { setLatest(await refresh()); setError("Preferences changed elsewhere. Review the current version and explicitly reapply your edits."); }
        catch { setError("Preferences changed elsewhere. Unable to load the current version."); }
      } else setError("Could not save preferences. Your edits are retained.");
    } finally { lock.current = false; setBusy(false); }
  }
  const list = (label: string, values: string[], update: (values: string[]) => void) => <label>{label}<textarea value={values.join("\n")} onChange={(event) => update(event.target.value.split("\n"))} /></label>;
  return <form onSubmit={submit}><fieldset disabled={busy}><legend>Review preferences</legend>
    <p>{origin === "sample" ? "Sample defaults are shown for review." : "Review all requirements and preferences before confirming."}</p>
    {snapshot && <p>Saved preference version {snapshot.version}.</p>}
    {activeVersion != null && <p>The active run remains pinned to preference version {activeVersion}.</p>}
    <fieldset><legend>Hard requirements</legend>
      <fieldset><legend>Allowed work modes</legend>{capabilities.supported_work_modes.map((mode) => <label key={mode}><input type="checkbox" checked={draft.hard.allowed_work_modes.includes(mode)} onChange={(event) => hard({ allowed_work_modes: event.target.checked ? [...draft.hard.allowed_work_modes, mode] : draft.hard.allowed_work_modes.filter((item) => item !== mode) as Mode[] })} />{mode}</label>)}</fieldset>
      <fieldset><legend>Office cities</legend>{capabilities.supported_cities.map((city) => <label key={city}><input type="checkbox" checked={draft.hard.allowed_cities.includes(city)} onChange={(event) => hard({ allowed_cities: event.target.checked ? [...draft.hard.allowed_cities, city] : draft.hard.allowed_cities.filter((item) => item !== city) as City[] })} />{city}</label>)}</fieldset>
      {draft.hard.allowed_cities.filter((city) => !capabilities.supported_cities.includes(city)).map((city) => <label key={city}><input type="checkbox" checked onChange={() => hard({ allowed_cities: draft.hard.allowed_cities.filter((item) => item !== city) })} />Unsupported location: {city}</label>)}
      <p>Remote eligibility is assessed for India. Disabling the India requirement removes that restriction and may include listings unavailable from India.</p>
      {([["require_india_remote_if_remote", "Require remote eligibility from India"], ["require_student_eligible", "Require student eligibility"], ["exclude_completed_degree_required", "Exclude listings requiring a completed degree"]] as const).map(([field, label]) => <label key={field}><input type="checkbox" checked={draft.hard[field] ?? false} onChange={(event) => hard({ [field]: event.target.checked })} />{label}</label>)}
      <label>Maximum experience a listing may require (years)<input type="number" min="0" step="any" value={experience} onChange={(event) => { setExperience(event.target.value); hard({ max_required_yoe: event.target.value === "" ? NaN : Number(event.target.value) }); }} /></label>
      {list("Excluded keywords, one per line", draft.hard.excluded_keywords ?? [], (values) => hard({ excluded_keywords: values.length === 1 && !values[0] ? [] : values }))}
    </fieldset>
    <fieldset><legend>Preferences</legend>
      {list("Target roles, one per line", draft.soft.target_roles, (values) => soft({ target_roles: values.length === 1 && !values[0] ? [] : values }))}
      {list("Preferred skills, one per line", draft.soft.preferred_skills, (values) => soft({ preferred_skills: values.length === 1 && !values[0] ? [] : values }))}
      <label><input type="checkbox" checked={draft.soft.prefer_startup ?? false} onChange={(event) => soft({ prefer_startup: event.target.checked })} />Prefer startups</label>
    </fieldset>
    <label>Add an office city<input value={cityInput} onChange={(event) => setCityInput(event.target.value)} /></label>
    <button type="button" onClick={() => {
      const city = canonicalCity(cityInput, capabilities.supported_cities);
      if (!capabilities.supported_cities.some((item) => item === city)) { setError("That location is unsupported. Your entry is retained."); return; }
      const supported = capabilities.supported_cities.find((item) => item === city)!;
      if (!draft.hard.allowed_cities.includes(supported)) hard({ allowed_cities: [...draft.hard.allowed_cities, supported] });
      setCityInput(""); setError("");
    }}>Add city</button>
    {snapshot && <label>Reason for change<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
    {latest && <section><h2>Current saved preferences, version {latest.version}</h2><pre>{JSON.stringify({ hard: latest.hard_constraints, soft: latest.soft_preferences }, null, 2)}</pre><button type="button" onClick={() => { setSnapshot(latest); setLatest(null); setError(""); }}>Reapply my edits against version {latest.version}</button></section>}
    {error && <p role="alert">{error}</p>}
    <button type="submit" disabled={busy || latest !== null}>{snapshot ? "Save preferences" : "Confirm profile and preferences"}</button>
  </fieldset></form>;
}
