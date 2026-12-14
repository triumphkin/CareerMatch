import { test, expect } from "@playwright/test";

test("production rejects unconfigured gateway requests without caching or leaking secrets", async ({ page, baseURL }) => {
  test.skip(test.info().project.name !== "chromium-desktop");
  if (!baseURL) throw new Error("Missing local web server");
  const origin = new URL(baseURL).origin;
  const sentinel = "sentinel_browser_supplied_service_token";
  const blocked: string[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin && (url.pathname === "/" || url.pathname.startsWith("/_next/")
      || url.pathname === "/api/cm/capabilities" || url.pathname === "/api/cm/unknown")) {
      await route.continue();
    } else {
      blocked.push(url.origin);
      await route.abort();
    }
  });
  await page.goto("/");
  const result = await page.evaluate(async (token) => {
    const request = async (path: string) => {
      const response = await fetch(path, { headers: { "x-cm-service-token": token } });
      return { status: response.status, cache: response.headers.get("cache-control"), body: await response.text() };
    };
    return Promise.all([request("/api/cm/capabilities"), request("/api/cm/unknown")]);
  }, sentinel);
  expect(result.map((reply) => reply.status)).toEqual([503, 404]);
  for (const reply of result) {
    expect(reply.cache).toContain("no-store");
    expect(reply.body).not.toContain(sentinel);
  }
  expect(await page.context().cookies()).toEqual([]);
  expect(blocked).toEqual([]);
});
