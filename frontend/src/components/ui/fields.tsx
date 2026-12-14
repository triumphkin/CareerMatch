"use client";

import { useId } from "react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { InlineError } from "./feedback";

type FieldText = { label: string; description?: string | undefined; error?: string | undefined };
type FrameProps = FieldText & { id: string; children: ReactNode };
function Frame({ id, label, description, error, children }: FrameProps) {
  return <div className="ui-field"><label htmlFor={id}>{label}</label>{description && <p id={`${id}-description`} className="ui-description">{description}</p>}{children}{error && <InlineError id={`${id}-error`}>{error}</InlineError>}</div>;
}
function describedBy(id: string, description?: string, error?: string, existing?: string) {
  return [existing, description ? `${id}-description` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}
export function InputField({ label, description, error, id: suppliedId, ...props }: FieldText & ComponentPropsWithRef<"input">) {
  const generatedId = useId(); const id = suppliedId ?? generatedId;
  return <Frame {...{ id, label, description, error }}><input {...props} id={id} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy(id, description, error, props["aria-describedby"])} /></Frame>;
}
export function TextareaField({ label, description, error, id: suppliedId, ...props }: FieldText & ComponentPropsWithRef<"textarea">) {
  const generatedId = useId(); const id = suppliedId ?? generatedId;
  return <Frame {...{ id, label, description, error }}><textarea {...props} id={id} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy(id, description, error, props["aria-describedby"])} /></Frame>;
}
export function SelectField({ label, description, error, id: suppliedId, children, ...props }: FieldText & ComponentPropsWithRef<"select">) {
  const generatedId = useId(); const id = suppliedId ?? generatedId;
  return <Frame {...{ id, label, description, error }}><select {...props} id={id} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy(id, description, error, props["aria-describedby"])}>{children}</select></Frame>;
}
type CheckProps = Omit<ComponentPropsWithRef<"input">, "type"> & FieldText;
function Check({ label, description, error, id: suppliedId, className = "", role, ...props }: CheckProps) {
  const generatedId = useId(); const id = suppliedId ?? generatedId;
  return <div className="ui-field"><label className="ui-check-label" htmlFor={id}><input {...props} id={id} type="checkbox" role={role} className={className} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy(id, description, error, props["aria-describedby"])} /><span>{label}</span></label>{description && <p id={`${id}-description`} className="ui-description">{description}</p>}{error && <InlineError id={`${id}-error`}>{error}</InlineError>}</div>;
}
export function Checkbox(props: CheckProps) { return <Check {...props} />; }
export function Toggle(props: Omit<CheckProps, "role">) { return <Check {...props} role="switch" className={`ui-toggle ${props.className ?? ""}`} />; }
