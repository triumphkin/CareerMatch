import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const repository = fileURLToPath(new URL("..", import.meta.url));
const productionURL = "http://127.0.0.1:3100";
const fixtureURL = "http://127.0.0.1:3101";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  forbidOnly: true,
  retries: 0,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: productionURL,
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "chromium-mobile", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "chromium-reduced-motion", use: { ...devices["Desktop Chrome"], reducedMotion: "reduce" } },
    ...(process.env.CM_EXTRA_BROWSERS === "1" ? [
      { name: "firefox-optional", use: { ...devices["Desktop Firefox"] } },
      { name: "webkit-optional", use: { ...devices["Desktop Safari"] } },
    ] : []),
  ],
  webServer: [
    {
      name: "production-placeholders",
      command: "npm --prefix frontend run test:server:production",
      cwd: repository,
      url: productionURL,
      env: { PLAYWRIGHT_TEST: "1", NEXT_TELEMETRY_DISABLED: "1" },
      reuseExistingServer: false,
      timeout: 180_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
    {
      name: "isolated-fixture-boundary",
      command: "npm --prefix frontend run test:server:fixtures",
      cwd: repository,
      url: fixtureURL,
      env: { PLAYWRIGHT_TEST: "1", NEXT_TELEMETRY_DISABLED: "1" },
      reuseExistingServer: false,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
    },
  ],
});
