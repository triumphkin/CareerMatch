import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import saved from "../../src/content/evaluation.generated.json" with { type: "json" };

test("saved evaluation renders without service requests and supports keyboard inspection", async ({ page }) => {
  const serviceRequests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    serviceRequests.push(new URL(route.request().url()).pathname);
    await route.abort();
  });
  const response = await page.goto("/evaluation");
  const html = await response!.text();
  expect(html).toContain("Provisional evidence");
  expect(html).toContain(saved.snapshot.source_sha256);
  await expect(page.getByText(saved.snapshot.recorded_attempts + "/" + saved.snapshot.expected_searches)).toBeVisible();
  const table = page.getByRole("region", { name: "Evaluation comparison" });
  await table.focus();
  await expect(table).toBeFocused();
  expect(await table.evaluate((el) => el.scrollWidth >= el.clientWidth)).toBe(true);
  await table.press("ArrowRight");
  const inspector = page.getByText("sc_001 · Retrieval only", { exact: true });
  await inspector.focus();
  await inspector.press("Enter");
  await expect(page.getByRole("heading", { name: "Requirements", exact: true })).toBeVisible();
  await expect(page.getByText("Gold review Pending. Claim review Pending.", { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(serviceRequests).toEqual([]);
  expect(errors).toEqual([]);
});
