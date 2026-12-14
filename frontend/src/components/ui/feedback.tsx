import type { ReactNode } from "react";
import { motionStyle } from "../../lib/motion/presence";

export function InlineError({ children, id }: { children: ReactNode; id?: string }) {
  return <p className="ui-error" id={id} role="alert">{children}</p>;
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "success" | "warning" }) {
  return <span className="ui-badge" data-tone={tone}>{children}</span>;
}
export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="ui-empty"><h2>{title}</h2><div>{children}</div>{action}</section>;
}
export function Skeleton({ label = "Loading content", rows = 3 }: { label?: string; rows?: number }) {
  return <div className="ui-skeleton" role="status" style={motionStyle}><span className="ui-sr-only">{label}</span>{Array.from({ length: Math.max(1, Math.min(10, rows)) }, (_, index) => <span className="ui-skeleton-line" aria-hidden="true" key={index} />)}</div>;
}
