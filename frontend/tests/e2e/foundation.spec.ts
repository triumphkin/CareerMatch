import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "../setup/browser";

const pages = [["/", "Worth applying for?"], ["/demo", "Try CareerMatch"], ["/evaluation", "Do specialized agents improve quality enough to justify their cost and latency?"], ["/about", "About & résumé"]] as const;

for (const [path, heading] of pages) {
  test(`direct route ${path} and accessibility @a11y`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
    await page.getByRole("link", { name: "Skip to main content" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();
    const accessibility = await new AxeBuilder({ page }).analyze();
    expect(accessibility.violations).toEqual([]);
  });
}

test("real navigation and reload preserve the selected route", async ({ page }) => {
  await page.goto("/");
  await page.locator("header").getByRole("link", { name: "Try V1", exact: true }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Try CareerMatch" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Worth applying for?", exact: true })).toBeVisible();
});

test("unknown routes return a real 404 and a recovery link", async ({ page }) => {
  const response = await page.goto("/missing-foundation-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Return to overview" }).click();
  await expect(page).toHaveURL("/");
});

test("public inputs cannot activate production fixtures", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-careermatch-test-runtime": "playwright", "x-playwright-test": "1" });
  const response = await page.goto("/demo?__cm_error=1&fixture=1&CAREERMATCH_TEST_RUNTIME=playwright");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Try CareerMatch" })).toBeVisible();
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
});

test.describe("isolated error fixture", () => {
  test("an intentional server error reaches the actual route boundary", async ({ page }) => {
    await page.goto("http://127.0.0.1:3101/demo?__cm_error=1");
    const boundary = page.locator("main section[role=alert]");
    await expect(boundary.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await expect(boundary).not.toContainText("CM_FOUNDATION_TEST_ERROR");
    await expect(boundary.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
