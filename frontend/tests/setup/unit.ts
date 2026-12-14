import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal("fetch", () => { throw new Error("Unexpected network request in a unit test."); });
  vi.stubGlobal("XMLHttpRequest", class { constructor() { throw new Error("Unexpected XMLHttpRequest in a unit test."); } });
  vi.stubGlobal("WebSocket", class { constructor() { throw new Error("Unexpected WebSocket in a unit test."); } });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
