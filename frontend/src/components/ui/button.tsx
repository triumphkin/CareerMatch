import type { ComponentPropsWithRef } from "react";

export type ButtonProps = ComponentPropsWithRef<"button"> & { pending?: boolean; pendingLabel?: string };
export function Button({ children, type = "button", disabled, pending = false, pendingLabel = "Working…", className = "", ...props }: ButtonProps) {
  return <button {...props} type={type} disabled={disabled || pending} aria-busy={pending || undefined} className={`ui-button ${className}`}>{pending ? pendingLabel : children}</button>;
}
