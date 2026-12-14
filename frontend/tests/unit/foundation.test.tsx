import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import OverviewPage from "@/app/page";
import AboutPage from "@/app/about/page";
import EvaluationPage from "@/app/evaluation/page";
import NotFound from "@/app/not-found";
import RootLayout from "@/app/layout";
import ErrorBoundary from "@/app/error";
import GlobalError from "@/app/global-error";
import { assertFixtureRuntime } from "../setup/runtime.mjs";
import { allowedRequest, allowedSocket } from "../setup/network-policy";

describe("foundation", () => {
  it.each([
    [AboutPage, "About & résumé"],
    [EvaluationPage, "Do specialized agents improve quality enough to justify their cost and latency?"], [NotFound, "Page not found"],
  ] as const)("renders a meaningful page: %s", (Page, heading) => {
    render(<Page />);
    expect(screen.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  });
  it("renders the seeker page", async () => {
    render(await OverviewPage({searchParams: Promise.resolve({})}));
    expect(screen.getByRole("heading", { level: 1, name: "Worth applying for?" })).toBeVisible();
  });
  it("provides language, navigation and a skip destination", async () => {
    const html = renderToStaticMarkup(<RootLayout>{await OverviewPage({searchParams: Promise.resolve({})})}</RootLayout>);
    expect(html).toContain('lang="en"');
    expect(html).toContain('href="#main-content"');
    expect(html).toContain('id="main-content"');
    for (const path of ["/", "/demo", "/evaluation", "/about"]) expect(html).toContain(`href="${path}"`);
  });
  it("allows boundary recovery without revealing error contents", async () => {
    const reset = vi.fn();
    render(<ErrorBoundary error={new Error("private test detail")} reset={reset} />);
    expect(screen.getByRole("alert")).not.toHaveTextContent("private test detail");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
  });
  it("provides a complete global error document", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error("private test detail")} reset={() => {}} />);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("CareerMatch could not load");
    expect(html).not.toContain("private test detail");
  });
  it("allows fixtures only in the isolated test development runtime", () => {
    expect(assertFixtureRuntime({ development: false })).toBe(false);
    expect(assertFixtureRuntime({ development: true, mode: "playwright", runner: "1" })).toBe(true);
    for (const input of [
      { development: false, mode: "playwright", runner: "1" },
      { development: true, mode: "playwright" },
      { development: true, mode: "unexpected", runner: "1" },
      { development: false, publicMode: "1" },
      { development: true, publicMode: "1" },
    ]) expect(() => assertFixtureRuntime(input)).toThrow();
  });
  it("denies providers, API calls, mutations and unknown sockets", () => {
    expect(allowedRequest("http://127.0.0.1:3100/demo?_rsc=fixture", "GET")).toBe(true);
    expect(allowedRequest("http://127.0.0.1:3100/_next/static/chunk.js", "GET")).toBe(true);
    for (const url of ["https://example.invalid/", "https://generativelanguage.googleapis.com/", "http://127.0.0.1:3100/api/search", "http://127.0.0.1:3100/unknown"]) {
      expect(allowedRequest(url, "GET")).toBe(false);
    }
    expect(allowedRequest("http://127.0.0.1:3100/demo", "POST")).toBe(false);
    expect(allowedSocket("ws://127.0.0.1:3101/_next/hmr")).toBe(true);
    expect(allowedSocket("wss://example.invalid/events")).toBe(false);
  });
});
