"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";

export const motion = { enterMs: 160, exitMs: 120, easing: "cubic-bezier(0.2, 0, 0, 1)" } as const;
export const motionStyle: CSSProperties & Record<"--motion-enter" | "--motion-exit" | "--motion-ease", string> = {
  "--motion-enter": `${motion.enterMs}ms`, "--motion-exit": `${motion.exitMs}ms`, "--motion-ease": motion.easing,
};
const query = "(prefers-reduced-motion: reduce)";
function subscribe(callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => true);
}

/** Visual lifetime only. The caller owns all domain/open state. */
export function usePresence(open: boolean) {
  const reduced = useReducedMotion();
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  const finishExit = useCallback(() => { if (!open) setPresent(false); }, [open]);
  const removeImmediately = useCallback(() => setPresent(false), []);
  useEffect(() => {
    if (open || !present) return;
    const timeout = window.setTimeout(finishExit, reduced ? 0 : motion.exitMs);
    return () => window.clearTimeout(timeout);
  }, [open, present, reduced, finishExit]);
  return { present, phase: open ? "open" as const : "closing" as const, finishExit, removeImmediately, reduced };
}
