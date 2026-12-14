"use client";

import { useId, useRef, useState } from "react";

export function uniqueTags(values: readonly string[]) {
  const seen = new Set<string>();
  return values.map((value) => value.trim().normalize("NFC")).filter((value) => {
    const key = value.toLowerCase();
    if (!value || seen.has(key)) return false;
    seen.add(key); return true;
  });
}
export function TagsInput({ label, values, onValuesChange, disabled = false }: {
  label: string; values: readonly string[]; onValuesChange: (values: string[]) => void; disabled?: boolean;
}) {
  const id = useId(); const input = useRef<HTMLInputElement>(null); const list = useRef<HTMLUListElement>(null);
  const composing = useRef(false);
  const [draft, setDraft] = useState(""); const [announcement, setAnnouncement] = useState("");
  const tags = uniqueTags(values);
  function remove(value: string) {
    onValuesChange(tags.filter((tag) => tag !== value));
    input.current?.focus(); setAnnouncement(`Removed ${value}.`);
  }
  return <div className="ui-field"><label htmlFor={id}>{label}</label><p id={`${id}-help`} className="ui-description">Enter adds a tag. With an empty input, Backspace selects the last removal button; press Backspace again to remove.</p>
    <ul ref={list} className="ui-tags" aria-label={`${label} tags`}>{tags.map((tag) => <li key={tag.toLowerCase()}><span>{tag}</span><button type="button" disabled={disabled} aria-label={`Remove ${tag}`} onClick={() => remove(tag)} onKeyDown={(event) => {
      if ((event.key === "Backspace" || event.key === "Delete") && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) { event.preventDefault(); remove(tag); }
    }}>×</button></li>)}</ul>
    <input ref={input} id={id} value={draft} disabled={disabled} aria-describedby={`${id}-help`} onChange={(event) => setDraft(event.target.value)} onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} onKeyDown={(event) => {
      if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
      if (event.key === "Enter") {
        event.preventDefault(); const value = draft.trim().normalize("NFC"); if (!value) return;
        const next = uniqueTags([...tags, value]);
        if (next.length === tags.length) setAnnouncement(`${value} is already added.`);
        else { onValuesChange(next); setAnnouncement(`Added ${value}.`); }
        setDraft("");
      } else if (event.key === "Backspace" && draft === "" && tags.length) {
        event.preventDefault(); list.current?.querySelector<HTMLButtonElement>("li:last-child button")?.focus();
        setAnnouncement("Last tag selected. Press Backspace again or Delete to remove.");
      }
    }} /><p className="ui-sr-only" role="status">{announcement}</p></div>;
}
