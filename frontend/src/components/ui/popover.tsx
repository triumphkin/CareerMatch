"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motionStyle, usePresence } from "../../lib/motion/presence";
import { restoreFocus } from "./overlay-lifecycle";

export function Popover({ label, children }: { label: string; children: ReactNode }) {
  const id = useId(); const trigger = useRef<HTMLButtonElement>(null); const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false); const { present, phase, finishExit } = usePresence(open);
  useLayoutEffect(() => {
    if (!present || !panel.current) return;
    const popup = panel.current;
    popup.showPopover();
    const position = () => {
      const anchor = trigger.current?.getBoundingClientRect(); if (!anchor) return;
      const rect = popup.getBoundingClientRect();
      popup.style.left = `${Math.max(12, Math.min(anchor.left, window.innerWidth - rect.width - 12))}px`;
      popup.style.top = `${Math.max(12, anchor.bottom + rect.height + 12 > window.innerHeight ? anchor.top - rect.height - 8 : anchor.bottom + 8)}px`;
    };
    position(); window.addEventListener("resize", position); window.addEventListener("scroll", position, true);
    return () => { popup.hidePopover(); window.removeEventListener("resize", position); window.removeEventListener("scroll", position, true); };
  }, [present]);
  useLayoutEffect(() => {
    if (phase === "open" && present) (panel.current?.querySelector<HTMLElement>("button, a[href], input, select, textarea, [tabindex='0']") ?? panel.current)?.focus();
    else if (panel.current?.contains(document.activeElement)) restoreFocus(trigger.current);
  }, [phase, present]);
  useLayoutEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return <><button type="button" ref={trigger} className="ui-button" aria-expanded={open} aria-controls={present ? id : undefined} aria-haspopup="dialog" onClick={() => setOpen(!open)}>{label}</button>
    {present && <div id={id} ref={panel} popover="manual" role="dialog" aria-label={label} tabIndex={-1} inert={phase === "closing"} className="ui-popover" data-phase={phase} style={motionStyle} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); restoreFocus(trigger.current); setOpen(false); } }} onBlur={(event) => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onAnimationEnd={(event) => { if (event.target === event.currentTarget && phase === "closing") finishExit(); }}>
      <h2>{label}</h2>{children}<button type="button" onClick={() => { restoreFocus(trigger.current); setOpen(false); }}>Close {label}</button>
    </div>}
  </>;
}
