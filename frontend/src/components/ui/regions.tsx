import type { ReactNode } from "react";

export function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return <details className="ui-accordion" open={defaultOpen}><summary>{title}</summary><div>{children}</div></details>;
}
export function TableRegion({ label, children }: { label: string; children: ReactNode }) {
  return <div className="ui-table-region" role="region" aria-label={label} tabIndex={0}>{children}</div>;
}
