import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Replay, parseManifest } from "@/features/replay/replay";
import saved from "@/content/replays/manifest.generated.json";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => vi.useRealTimers());

test("pause, seek and restart work without service calls", () => {
  vi.useFakeTimers();
  render(<Replay slug={saved.replay.scenario_slug} />);
  expect(screen.getByText("Illustrative walkthrough · Synthetic listings")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 1");
  fireEvent.click(screen.getByRole("button", { name: /matching · stage started/ }));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 3");
  fireEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 1");
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(1200));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 3");
  expect(screen.queryByRole("button", { name: "Relevant" })).toBeNull();
});

test("reduced motion permits manual stage inspection", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  render(<Replay slug={saved.replay.scenario_slug} />);
  expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /matching · stage started/ }));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 3");
});

test.each(["mode", "evidence", "version", "events", "missing"])("rejects invalid %s", (field) => {
  const bad = structuredClone(saved);
  if (field === "mode") bad.mode = "recorded_real";
  if (field === "evidence") bad.replay.evidence.run_id = "wrong";
  if (field === "version") bad.version = 99;
  if (field === "events") bad.replay.events.reverse();
  if (field === "missing") {
    for (const key of Object.keys(bad.replay.evidence.candidate_evidence)) {
      Reflect.deleteProperty(bad.replay.evidence.candidate_evidence, key);
    }
  }
  expect(parseManifest(bad)).toBeNull();
});

test("a direct unknown slug has a safe unavailable state", () => {
  render(<Replay slug="missing" />);
  expect(screen.getByRole("heading", { name: "Walkthrough unavailable" })).toBeVisible();
});

test("rapid stage selection never starts a request or autoplay", () => {
  vi.useFakeTimers();
  render(<Replay slug={saved.replay.scenario_slug} />);
  for (let i = 0; i < 6; i++) {
    fireEvent.click(screen.getByRole("button", { name: /matching · stage started/ }));
    fireEvent.click(screen.getByRole("button", { name: /queued · task queued/ }));
  }
  act(() => vi.advanceTimersByTime(5000));
  expect(screen.getByRole("status")).toHaveTextContent("Selected event 1");
});
