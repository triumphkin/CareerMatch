import { expect, test } from "@playwright/test";
import { mockWorkspace } from "../../src/features/workspace/browser-test-support";
import session from "../../../tests/fixtures/web/session.json" with { type: "json" };
import result from "../../../tests/fixtures/web/pass_unknown_reject.json" with { type: "json" };
import evidence from "../../../tests/fixtures/web/evidence_snapshot.json" with { type: "json" };

// Explicit synthetic browser responses. No worker, provider or database.
test("inspect a long match and a rejection, then return to the triggering card", async ({ page }) => {
  await mockWorkspace(page);
  const run = result.payload;
  const snapshot = structuredClone(evidence.payload);
  const longExcerpt = "Python ".repeat(500) + "end of listing";
  snapshot.jobs.job_001.excerpts.job_001_ex_02 = longExcerpt;
  const headers = { "x-cm-session-scope": "a".repeat(64), "cache-control": "no-store" };
  await page.route("**/api/cm/session", (route) => route.fulfill({ headers, json: {
    ...session.payload, active_profile_id: null, selected_run_id: run.run_id, expires_at: "2099-01-01T00:00:00Z",
  } }));
  await page.route("**/api/cm/searches/" + run.run_id, (route) => route.fulfill({ headers, json: run }));
  await page.route("**/api/cm/searches/" + run.run_id + "/evidence", (route) => route.fulfill({ headers, json: snapshot }));
  await page.goto("/demo");
  const match = page.getByRole("article").first().getByRole("button", { name: "Inspect evidence · Python" });
  await match.focus();
  await match.press("Enter");
  const sheet = page.getByRole("dialog", { name: "Run evidence" });
  await expect(sheet.getByRole("heading", { name: "Run evidence" })).toBeFocused();
  await expect(sheet.locator("mark").last()).toHaveText(longExcerpt);
  await expect.poll(() => sheet.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await sheet.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await sheet.evaluate((el) => el.scrollTop > 0 && el.scrollWidth <= el.clientWidth)).toBe(true);
  const close = sheet.getByRole("button", { name: "Close Run evidence" });
  await expect(close).toBeInViewport();
  await close.click();
  await expect(match).toBeFocused();

  const rejection = page.getByRole("button", { name: "Inspect check · experience limit" });
  await rejection.click();
  await expect(sheet.locator("mark")).toHaveText(snapshot.jobs.job_003.excerpts.job_003_ex_04);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(rejection).toBeFocused();
});
