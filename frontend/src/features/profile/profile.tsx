"use client";

import { useEffect, useRef, useState } from "react";
import type { Capabilities, ExtractionPreview, ProfileView, UserStatement } from "@/lib/api/generated/web-contract";
import { textInput } from "@/lib/api/schemas";

export type Mode = "sample" | "text" | "pdf";
export type DraftInput = { mode: "sample"; key: string } | { mode: "text"; key: string; name: string; text: string } | { mode: "pdf"; key: string; name: string; file: File };
export type ProfileInputValue = { mode: Mode; name: string; text: string; file: File | null; key?: string | null };
export type ReviewSelection = { confirmedEvidenceIds: string[]; selfReportedSkills: UserStatement[] };

export function ProfileInput({ capabilities, createDraft, onDraft, initial, onInputChange }: {
  capabilities: Capabilities;
  initial?: ProfileInputValue;
  onInputChange?: (value: ProfileInputValue) => void;
  createDraft: (input: DraftInput) => Promise<ProfileView>;
  onDraft: (draft: ProfileView) => void;
}) {
  const [mode, setMode] = useState<Mode>(initial?.mode ?? "sample");
  const [name, setName] = useState(initial?.name ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [file, setFile] = useState<File | null>(initial?.file ?? null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  const busy = useRef<number | null>(null);
  const key = useRef<string | null>(initial?.key ?? null);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => () => { generation.current++; }, []);
  function changed(patch: Partial<ProfileInputValue> = {}) {
    onInputChange?.({ mode, name, text, file, key: null, ...patch });
    generation.current++;
    key.current = null;
    busy.current = null;
    setPending(false);
    setError("");
  }
  function choose(files: FileList | null) {
    changed({ file: null });
    setFile(null);
    if (!files || files.length === 0) return;
    const candidate = files[0];
    const max = capabilities.upload_limits.max_pdf_bytes;
    if (files.length !== 1) setError("Choose one PDF.");
    else if (!candidate || !capabilities.upload_limits.accepted_media_types.includes(candidate.type as "application/pdf")) setError("Choose a PDF file.");
    else if (!candidate.size || !max || candidate.size > max) setError("The PDF is empty or exceeds the upload limit.");
    else { setFile(candidate); onInputChange?.({ mode, name, text, file: candidate, key: null }); }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current !== null) return;
    const limits = capabilities.upload_limits;
    if (mode !== "sample" && (!limits.max_name_chars || !textInput(name, limits.max_name_chars))) {
      setError("Enter your name.");
      return;
    }
    if (mode === "text" && (!limits.max_text_chars || !textInput(text, limits.max_text_chars))) {
      setError("Enter résumé text within the allowed limit.");
      return;
    }
    if (mode === "pdf" && file && (!file.size || file.type !== "application/pdf" || file.size > (limits.max_pdf_bytes ?? 0))) { setError("The PDF is invalid or exceeds the current upload limit."); return; }
    if (mode === "pdf" && !file) { setError("Choose a PDF."); return; }
    const operationKey = key.current ?? crypto.randomUUID();
    key.current = operationKey;
    onInputChange?.({ mode, name, text, file, key: operationKey });
    const request: DraftInput = mode === "sample" ? { mode, key: operationKey }
      : mode === "text" ? { mode, key: operationKey, name, text }
        : { mode, key: operationKey, name, file: file! };
    const current = generation.current;
    busy.current = current;
    setPending(true);
    setError("");
    try {
      const draft = await createDraft(request);
      if (current === generation.current) onDraft(draft);
    } catch {
      if (current === generation.current) setError("Could not create the draft. You can retry or use pasted text if your PDF is scanned or locked.");
    } finally {
      if (busy.current === current) busy.current = null;
      if (current === generation.current) setPending(false);
    }
  }
  return <form onSubmit={submit}>
    <fieldset className="cm-input"><legend>Choose an input</legend>
      {(["sample", "text", "pdf"] as const).map((option) => <label key={option}>
        <input type="radio" name="profile-input" checked={mode === option} onChange={() => { changed({ mode: option }); setMode(option); }} />
        {option === "sample" ? "Sample profile" : option === "text" ? "Pasted text" : "PDF"}
      </label>)}
    </fieldset>
    {mode === "sample" && <p>Use Asha’s fictional profile to try the search without uploading a résumé.</p>}
    {mode !== "sample" && <><p>Your résumé is processed on the server. Text or page images may be sent to Gemini. Your session data is retained until deletion or expiry.</p>
      <label>Name <input value={name} onChange={(event) => { changed({ name: event.target.value }); setName(event.target.value); }} /></label></>}
    {mode === "text" && <label>Résumé text <textarea value={text} onChange={(event) => { changed({ text: event.target.value }); setText(event.target.value); }} /></label>}
    {mode === "pdf" && <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); choose(event.dataTransfer.files); }}>
      <label>PDF file <input ref={picker} type="file" accept={capabilities.upload_limits.accepted_media_types.join(",")} onChange={(event) => choose(event.target.files)} /></label>
      <p>Drop one PDF here or use the file picker.</p>
      {file && <p>{file.name} <button type="button" onClick={() => { changed({ file: null }); setFile(null); if (picker.current) picker.current.value = ""; }}>Clear file</button></p>}
    </div>}
    {error && <p role="alert">{error}</p>}
    {pending && <p role="status">Creating draft…</p>}
    <button type="submit" disabled={pending || (mode === "sample" ? !capabilities.sample.available : !capabilities.fresh_extraction.available)}>Create draft</button>
  </form>;
}

export function EvidenceReview({ draft, preview, onChange, initialSelection, readOnly = false }: {
  draft: ProfileView;
  initialSelection?: ReviewSelection;
  readOnly?: boolean;
  preview: ExtractionPreview | null;
  onChange: (selection: ReviewSelection) => void;
}) {
  const [included, setIncluded] = useState(() => initialSelection?.confirmedEvidenceIds ?? draft.evidence.map((item) => item.evidence_id));
  const [statements, setStatements] = useState<UserStatement[]>(initialSelection?.selfReportedSkills ?? []);
  const [skill, setSkill] = useState("");
  const [statement, setStatement] = useState("");
  const [error, setError] = useState("");
  function update(ids: string[], additions: UserStatement[]) {
    setIncluded(ids); setStatements(additions);
    onChange({ confirmedEvidenceIds: ids, selfReportedSkills: additions });
  }
  return <section>
    <h2>Review evidence for {draft.name}</h2>
    {preview && preview.profile_id === draft.profile_id && preview.profile_version === draft.profile_version && preview.available && <section>
      <h3>Extracted text</h3><p>{preview.text}</p>{preview.truncated && <p>Preview truncated.</p>}
    </section>}
    {draft.evidence.map((item) => <article key={item.evidence_id}>
      <label><input type="checkbox" disabled={readOnly} checked={included.includes(item.evidence_id)} onChange={(event) =>
        update(event.target.checked ? [...included, item.evidence_id] : included.filter((id) => id !== item.evidence_id), statements)} />{item.skill}</label>
      <p>{item.source_excerpt}</p><p>Source: {item.source_type.replaceAll("_", " ")} · {item.verification_status.replaceAll("_", " ")}</p>
    </article>)}
    {!readOnly && <><h3>Add a self-reported statement</h3>
    <p>Share a recent project or skill your résumé leaves out.</p>
    <label>Skill <input value={skill} onChange={(event) => setSkill(event.target.value)} /></label>
    <label>Statement <textarea value={statement} onChange={(event) => setStatement(event.target.value)} /></label>
    <button type="button" onClick={() => {
      if (statements.length >= 50) { setError("At most 50 self-reported statements are allowed."); return; }
      if (!textInput(skill, 200) || !textInput(statement, 5000)) { setError("Enter a skill and statement within the allowed limits."); return; }
      if (statements.some((item) => item.skill.trim().toLowerCase() === skill.trim().toLowerCase())) { setError("That skill has already been added."); return; }
      update(included, [...statements, { skill, statement }]); setSkill(""); setStatement(""); setError("");
    }}>Add statement</button>
    {error && <p role="alert">{error}</p>}
    </>}
    {statements.map((item, index) => <p key={index}>{item.skill}: {item.statement} (self-reported) {!readOnly && <button type="button" onClick={() => update(included, statements.filter((_, i) => i !== index))}>Remove</button>}</p>)}
  </section>;
}
