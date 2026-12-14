import { readFileSync } from "node:fs";
import { createContext, useContext, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Navigation } from "@/components/layout/navigation";
import { AppProviders } from "@/components/layout/app-providers";
import { isCurrentRoute, navigation, pageTitle } from "@/content/navigation";

const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname, useSearchParams: () => new URLSearchParams() }));

beforeEach(() => {
  route.pathname = "/";
  vi.stubGlobal("matchMedia", vi.fn().mockImplementation(() => ({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })));
});

describe("navigation", () => {
  it.each(navigation)("uses URL state for $href", ({ href, label, title }) => {
    route.pathname = href;
    render(<Navigation />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: href === "/" ? "For job seekers" : label })).toHaveAttribute("aria-current", "page");
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
    expect(document.title).toBe(`${title} | CareerMatch`);
  });
  it("updates active route after external navigation, without click history", () => {
    const { rerender } = render(<Navigation />);
    route.pathname = "/evaluation";
    rerender(<Navigation />);
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Evaluation" })).toHaveAttribute("aria-current", "page");
  });
  it("does not mark similar prefixes or unknown routes as current", () => {
    expect(isCurrentRoute("/demonstration", "/demo")).toBe(false);
    expect(isCurrentRoute("/demo/session", "/demo")).toBe(true);
    expect(isCurrentRoute("/about", "/")).toBe(false);
    expect(pageTitle("/missing-foundation-page")).toBe("Page not found | CareerMatch");
  });
  it("closes a mobile menu with Escape and restores focus to its summary", async () => {
    route.pathname = "/demo";
    vi.stubGlobal("matchMedia", () => ({matches: false, addEventListener() {}, removeEventListener() {}}));
    render(<Navigation />);
    await userEvent.click(screen.getByText("Menu"));
    const link = screen.getByRole("link", { name: "Evaluation" });
    link.focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByText("Menu").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("Menu")).toHaveFocus();
  });
});

it("keeps session, query and workflow provider state when route children change", async () => {
  type Counter = [number, Dispatch<SetStateAction<number>>];
  const Session = createContext<Counter | null>(null);
  const Query = createContext<Counter | null>(null);
  const Workflow = createContext<Counter | null>(null);
  const mounted = vi.fn();
  function SessionProvider({ children }: { children: ReactNode }) {
    const value = useState(() => { mounted("session"); return 0; });
    return <Session.Provider value={value}>{children}</Session.Provider>;
  }
  function QueryProvider({ children }: { children: ReactNode }) {
    const value = useState(() => { mounted("query"); return 0; });
    return <Query.Provider value={value}>{children}</Query.Provider>;
  }
  function WorkflowProvider({ children }: { children: ReactNode }) {
    const value = useState(() => { mounted("workflow"); return 0; });
    return <Workflow.Provider value={value}>{children}</Workflow.Provider>;
  }
  function Probe({ path }: { path: string }) {
    const session = useContext(Session);
    const query = useContext(Query);
    const workflow = useContext(Workflow);
    if (!session || !query || !workflow) throw new Error("Missing test provider");
    return <><p>{path}</p>{([session, query, workflow] as const).map(([count, setCount], index) => <button key={index} onClick={() => setCount(count + 1)}>Scope {index}: {count}</button>)}</>;
  }
  const providers = { Session: SessionProvider, Query: QueryProvider, Workflow: WorkflowProvider };
  const { rerender } = render(<AppProviders providers={providers}><Probe path="/" /></AppProviders>);
  for (const button of screen.getAllByRole("button")) await userEvent.click(button);
  rerender(<AppProviders providers={providers}><Probe path="/demo" /></AppProviders>);
  expect(mounted).toHaveBeenCalledTimes(3);
  for (let i = 0; i < 3; i++) expect(screen.getByRole("button", { name: `Scope ${i}: 1` })).toBeVisible();
});

it("meets measured text, control-boundary and focus contrast on declared surfaces", () => {
  const css = readFileSync("src/styles/tokens.css", "utf8");
  const tokens = Object.fromEntries([...css.matchAll(/--color-([\w-]+):\s*(#[a-f0-9]{6})/g)].map((match) => [match[1], match[2]]));
  function luminance(name: string) {
    const hex = tokens[name];
    if (!hex) throw new Error(`Missing color token: ${name}`);
    const channels = [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return channels.reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index]!, 0);
  }
  const ratio = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
  for (const background of ["background", "surface", "surface-raised", "active"]) {
    for (const foreground of ["text", "muted", "accent", "accent-hover"]) expect(ratio(foreground, background), `${foreground}/${background}`).toBeGreaterThanOrEqual(4.5);
    expect(ratio("focus", background)).toBeGreaterThanOrEqual(3);
  }
  for (const background of ["background", "surface", "surface-raised"]) expect(ratio("border", background)).toBeGreaterThanOrEqual(3);
  expect(ratio("text", "selection")).toBeGreaterThanOrEqual(4.5);
});
