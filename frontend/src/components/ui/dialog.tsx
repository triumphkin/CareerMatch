"use client";

import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { motionStyle, usePresence } from "../../lib/motion/presence";
import { Button } from "./button";
import { lockBodyScroll, restoreFocus } from "./overlay-lifecycle";

export type DialogProps = {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string;
  children: ReactNode; variant?: "dialog" | "sheet"; returnFocusRef?: RefObject<HTMLElement | null>;
};
export function Dialog({ open, onOpenChange, title, description, children, variant = "dialog", returnFocusRef }: DialogProps) {
  const id = useId(); const node = useRef<HTMLDialogElement>(null);
  const { present, phase, finishExit, removeImmediately } = usePresence(open);
  useLayoutEffect(() => {
    if (!present || !node.current) return;
    const dialog = node.current;
    const origin = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const returnTarget = returnFocusRef?.current ?? origin;
    const release = lockBodyScroll();
    try { dialog.showModal(); } catch (error) { release(); throw error; }
    // A static heading gives long content a predictable starting point.
    dialog.querySelector<HTMLElement>("h2")?.focus();
    return () => { dialog.close(); release(); restoreFocus(returnTarget); };
  }, [present, returnFocusRef]);
  if (!present) return null;
  return <dialog ref={node} className="ui-dialog" data-variant={variant} data-phase={phase} style={motionStyle} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined} onCancel={(event) => { event.preventDefault(); onOpenChange(false); }} onClose={() => {
    // A native form has already hidden the element; there is no exit to animate.
    if (open) onOpenChange(false);
    removeImmediately();
  }} onAnimationEnd={(event) => { if (event.target === event.currentTarget && phase === "closing") finishExit(); }}>
    <div className="ui-dialog-header"><h2 id={`${id}-title`} tabIndex={-1}>{title}</h2><Button aria-label={`Close ${title}`} onClick={() => onOpenChange(false)}>Close</Button></div>
    {description && <p id={`${id}-description`}>{description}</p>}
    <div className="ui-dialog-content">{children}</div>
  </dialog>;
}
export function Sheet(props: Omit<DialogProps, "variant">) { return <Dialog {...props} variant="sheet" />; }
