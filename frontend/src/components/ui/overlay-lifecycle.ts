let locks = 0;
let restore: (() => void) | undefined;

/** Reference-counted so nested modal teardown cannot unlock another modal. */
export function lockBodyScroll() {
  if (locks++ === 0) {
    const body = document.body;
    const overflow = body.style.overflow; const padding = body.style.paddingRight;
    const scrollbar = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    body.style.overflow = "hidden";
    if (scrollbar) body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight || "0") + scrollbar}px`;
    restore = () => { body.style.overflow = overflow; body.style.paddingRight = padding; };
  }
  let released = false;
  return () => { if (!released) { released = true; if (--locks === 0) { restore?.(); restore = undefined; } } };
}
export function restoreFocus(target: HTMLElement | null) {
  if (!target?.isConnected || target.closest("[inert], [hidden], dialog:not([open])")) return;
  for (let node: HTMLElement | null = target; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden") return;
  }
  target.focus({ preventScroll: true });
}
