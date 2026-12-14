import { createRef, useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Accordion, Badge, Button, Checkbox, Dialog, EmptyState, InlineError, InputField, Popover, SelectField, Sheet, Skeleton, TableRegion, TagsInput, TextareaField, Toggle, uniqueTags } from "@/components/ui";
import { lockBodyScroll } from "@/components/ui/overlay-lifecycle";
import { motion, usePresence } from "@/lib/motion/presence";

let reduced = false;
const listeners = new Set<() => void>();
const nativeMethods = [
  [HTMLDialogElement.prototype, "showModal", function(this: HTMLDialogElement) { this.setAttribute("open", ""); }],
  [HTMLDialogElement.prototype, "close", function(this: HTMLDialogElement) { this.removeAttribute("open"); }],
  [HTMLElement.prototype, "showPopover", function(this: HTMLElement) { this.hidden = false; this.style.display = "block"; }],
  [HTMLElement.prototype, "hidePopover", function(this: HTMLElement) { this.hidden = true; this.style.display = "none"; }],
] as const;
const descriptors = nativeMethods.map(([prototype, key]) => Object.getOwnPropertyDescriptor(prototype, key));
beforeAll(() => {
  // jsdom doubles do not claim native focus-trap/top-layer behavior; E2E verifies it.
  nativeMethods.forEach(([prototype, key, value]) => Object.defineProperty(prototype, key, { configurable: true, value }));
});
afterAll(() => nativeMethods.forEach(([prototype, key], index) => {
  const descriptor = descriptors[index];
  if (descriptor) Object.defineProperty(prototype, key, descriptor); else Reflect.deleteProperty(prototype, key);
}));
beforeEach(() => {
  reduced = false; listeners.clear();
  vi.stubGlobal("matchMedia", () => ({ get matches() { return reduced; }, addEventListener: (_name: string, callback: () => void) => listeners.add(callback), removeEventListener: (_name: string, callback: () => void) => listeners.delete(callback) }));
});
afterEach(() => { vi.useRealTimers(); document.body.style.overflow = ""; document.body.style.paddingRight = ""; });

it("associates unique labels, descriptions, custom hints and errors", () => {
  render(<><p id="external-help">External hint</p><InputField label="Name" description="Name hint" error="Name required" aria-describedby="external-help" /><InputField label="Second name" /><TextareaField label="Notes" error="Notes required" /><SelectField label="Choice" description="Choose one"><option>One</option></SelectField></>);
  const input = screen.getByRole("textbox", { name: "Name" });
  expect(input).toHaveAccessibleDescription("External hint Name hint Name required");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input.id).not.toBe(screen.getByLabelText("Second name").id);
  expect(screen.getByLabelText("Notes")).toHaveAccessibleDescription("Notes required");
  expect(screen.getByRole("combobox", { name: "Choice" })).toHaveAccessibleDescription("Choose one");
});
it("keeps pending and disabled buttons inert and defaults to non-submit", async () => {
  const click = vi.fn();
  render(<><Button pending onClick={click}>Save</Button><Button disabled onClick={click}>Disabled</Button><Button onClick={click}>Ready</Button></>);
  const pending = screen.getByRole("button", { name: "Working…" });
  expect(pending).toBeDisabled(); expect(pending).toHaveAttribute("aria-busy", "true");
  await userEvent.click(pending); await userEvent.click(screen.getByRole("button", { name: "Disabled" }));
  expect(click).not.toHaveBeenCalled();
  const ready = screen.getByRole("button", { name: "Ready" }); expect(ready).toHaveAttribute("type", "button");
  await userEvent.click(ready); expect(click).toHaveBeenCalledOnce();
});
it("lets feature modules focus controls through native React refs", () => {
  const button = createRef<HTMLButtonElement>(); const input = createRef<HTMLInputElement>();
  render(<><Button ref={button}>Trigger</Button><InputField label="Ref field" ref={input} /></>);
  input.current?.focus(); expect(screen.getByLabelText("Ref field")).toHaveFocus();
  button.current?.focus(); expect(screen.getByRole("button", { name: "Trigger" })).toHaveFocus();
});
it("retains checkbox and switch keyboard semantics", async () => {
  render(<><Checkbox label="Consent" /><Toggle label="Setting" defaultChecked /></>);
  const checkbox = screen.getByRole("checkbox", { name: "Consent" }); checkbox.focus();
  await userEvent.keyboard(" "); expect(checkbox).toBeChecked();
  const toggle = screen.getByRole("switch", { name: "Setting" }); toggle.focus();
  await userEvent.keyboard(" "); expect(toggle).not.toBeChecked();
});
function TagProbe({ disabled = false }: { disabled?: boolean }) {
  const [values, setValues] = useState(["Python"]);
  return <TagsInput label="Skills" values={values} onValuesChange={setValues} disabled={disabled} />;
}
describe("tags", () => {
  it("deduplicates case, whitespace and canonical Unicode without mutating inputs", () => {
    const values = [" Python ", "python", "", "café", "cafe\u0301"];
    expect(uniqueTags(values)).toEqual(["Python", "café"]); expect(values).toHaveLength(5);
  });
  it("adds only on Enter and exposes named removal controls", async () => {
    render(<TagProbe />);
    await userEvent.type(screen.getByLabelText("Skills"), "React"); expect(screen.queryByRole("button", { name: "Remove React" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Enter}"); expect(screen.getByRole("button", { name: "Remove React" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Added React.");
    await userEvent.type(screen.getByLabelText("Skills"), " python {Enter}");
    expect(screen.getAllByRole("button", { name: /Remove/ })).toHaveLength(2);
  });
  it("uses deliberate two-step Backspace and returns focus after removal", async () => {
    render(<TagProbe />); const input = screen.getByLabelText("Skills"); input.focus();
    await userEvent.keyboard("{Backspace}"); const remove = screen.getByRole("button", { name: "Remove Python" });
    expect(remove).toHaveFocus(); expect(remove).toBeInTheDocument();
    await userEvent.keyboard("{Backspace}"); expect(screen.queryByRole("button", { name: "Remove Python" })).not.toBeInTheDocument(); expect(input).toHaveFocus();
  });
  it("does not intercept typing, IME Enter or legacy composing key code", () => {
    const change = vi.fn(); render(<TagsInput label="Skills" values={["Python"]} onValuesChange={change} />);
    const input = screen.getByLabelText("Skills"); fireEvent.change(input, { target: { value: "日本語" } });
    fireEvent.compositionStart(input); fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.compositionEnd(input); fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    fireEvent.keyDown(input, { key: "Backspace" }); expect(change).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" }); expect(change).toHaveBeenCalledWith(["Python", "日本語"]);
  });
  it("disables both editing and removal", async () => {
    render(<TagProbe disabled />); expect(screen.getByLabelText("Skills")).toBeDisabled();
    const remove = screen.getByRole("button", { name: "Remove Python" }); expect(remove).toBeDisabled();
    await userEvent.click(remove); expect(remove).toBeInTheDocument();
  });
});
it("renders native disclosure, static badges, meaningful status and labelled regions", async () => {
  render(<><Accordion title="Details"><p>Extra details</p></Accordion><Badge>Ready</Badge><Skeleton label="Loading jobs" rows={4} /><InlineError>Try again later</InlineError><EmptyState title="No jobs"><p>Adjust your filters.</p></EmptyState><TableRegion label="Results"><table><caption>Example</caption><tbody><tr><td>Value</td></tr></tbody></table></TableRegion></>);
  expect(screen.getAllByRole("status")).toHaveLength(1); expect(screen.getByRole("status")).toHaveTextContent("Loading jobs");
  expect(screen.getByRole("alert")).toHaveTextContent("Try again later");
  expect(screen.getByRole("region", { name: "Results" })).toHaveAttribute("tabindex", "0");
  await userEvent.click(screen.getByText("Details")); expect(screen.getByText("Details").closest("details")).toHaveAttribute("open");
});
function PresenceProbe({ open }: { open: boolean }) {
  const state = usePresence(open); return state.present ? <span data-phase={state.phase}>Present</span> : null;
}
it("cancels a stale exit timer on rapid reopen and on unmount", () => {
  vi.useFakeTimers(); const { rerender, unmount } = render(<PresenceProbe open />);
  rerender(<PresenceProbe open={false} />); act(() => vi.advanceTimersByTime(motion.exitMs / 2));
  rerender(<PresenceProbe open />); act(() => vi.advanceTimersByTime(motion.exitMs * 2));
  expect(screen.getByText("Present")).toHaveAttribute("data-phase", "open");
  rerender(<PresenceProbe open={false} />); unmount(); expect(vi.getTimerCount()).toBe(0);
});
it("responds to reduced-motion changes and removes an exiting presence promptly", () => {
  vi.useFakeTimers(); const { rerender } = render(<PresenceProbe open />);
  rerender(<PresenceProbe open={false} />);
  act(() => { reduced = true; listeners.forEach((listener) => listener()); vi.advanceTimersByTime(0); });
  act(() => vi.advanceTimersByTime(0)); expect(screen.queryByText("Present")).not.toBeInTheDocument();
});
it("reference-counts scroll locks and restores exact prior body styles", () => {
  document.body.style.overflow = "clip"; document.body.style.paddingRight = "7px";
  const first = lockBodyScroll(); const second = lockBodyScroll(); first(); first();
  expect(document.body.style.overflow).toBe("hidden"); second();
  expect(document.body.style.overflow).toBe("clip"); expect(document.body.style.paddingRight).toBe("7px");
});
it("cleans up modal scroll and restores focus on owner unmount", () => {
  render(<button>Origin</button>); const origin = screen.getByRole("button", { name: "Origin" }); origin.focus();
  const { unmount } = render(<Dialog open onOpenChange={() => {}} title="Example"><InputField label="Inside" /></Dialog>);
  expect(screen.getByRole("dialog", { name: "Example" })).toBeVisible(); expect(document.body.style.overflow).toBe("hidden");
  expect(screen.getByRole("heading", { name: "Example" })).toHaveFocus();
  unmount(); expect(document.body.style.overflow).toBe(""); expect(origin).toHaveFocus();
});
it("exposes explicit close and Escape requests without hiding content prematurely", async () => {
  const change = vi.fn(); render(<Sheet open onOpenChange={change} title="Example sheet"><p>Content</p></Sheet>);
  const dialog = screen.getByRole("dialog", { name: "Example sheet" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Close Example sheet" })); expect(change).toHaveBeenCalledWith(false);
  const cancel = new Event("cancel", { bubbles: false, cancelable: true }); fireEvent(dialog, cancel);
  expect(cancel.defaultPrevented).toBe(true); expect(dialog).toBeVisible();
  change.mockClear(); fireEvent(dialog, new Event("close")); expect(change).toHaveBeenCalledWith(false);
});
it("restores popover focus on Escape and makes closing content inert", async () => {
  render(<Popover label="Options"><Button>Choice</Button></Popover>);
  const trigger = screen.getByRole("button", { name: "Options" }); await userEvent.click(trigger);
  expect(screen.getByRole("button", { name: "Choice" })).toHaveFocus();
  await userEvent.keyboard("{Escape}"); expect(trigger).toHaveFocus();
  const popup = document.querySelector('[popover="manual"]');
  expect(popup).toHaveAttribute("inert"); expect(popup).toHaveAttribute("data-phase", "closing");
});
