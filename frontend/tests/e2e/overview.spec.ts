import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("follow a fictional requirement, inspect the engine and switch sides", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/**", async (route) => {
    requests.push(new URL(route.request().url()).pathname);
    await route.abort();
  });
  await page.goto("/");
  const header = page.locator(".site-header");
  const cta = header.getByRole("link", { name: "Try V1" });
  await expect(cta).toHaveAttribute("href", "/demo");
  await expect(cta).toBeInViewport();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Worth applying for?");
  const check = page.getByRole("link", { name: "Check the fit for AI Engineering Intern" });
  await check.focus();
  await check.press("Enter");
  await expect(page.locator("#fit-0")).toBeInViewport();
  await expect(page.locator("#fit-0")).toContainText("Applicants must live in the US.");
  await page.getByRole("link", { name: /Explore how it works/ }).click();
  const stage = page.getByText("Match and verify", { exact: true });
  await stage.focus();
  await stage.press("Enter");
  await expect(page.getByText(/Matching explains supported fits/)).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await header.getByRole("link", { name: "For recruiters" }).click();
  await expect(page.locator("h1")).toHaveText("Start with the work.");
  await page.getByRole("link", { name: "Review project" }).click();
  await expect(page.locator("#candidate")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(requests).toEqual([]);
});

test("essential copy and native disclosures work without JavaScript at 320px", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  try {
    const page = await context.newPage();
    await page.goto(baseURL + "/");
    await expect(page.locator("h1")).toHaveText("Worth applying for?");
    await expect(page.getByText("Skip this one")).toBeVisible();
    await page.getByText("Review your evidence", { exact: true }).click();
    await expect(page.getByText(/Extraction produces a draft/)).toBeVisible();
    await expect(page.getByRole("link", { name: /Inspect the evaluation/ })).toHaveAttribute("href", "/evaluation");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  } finally {
    await context.close();
  }
});
