import { test, expect } from "@playwright/test";
import { mockWorkspace } from "../../src/features/workspace/browser-test-support";

test("a guided search restores after reload without reposting", async ({ page }) => {
  const calls = await mockWorkspace(page);
  await page.goto("/demo");
  const pane = page.locator("#cm-explanation");
  const mobile = (page.viewportSize()?.width ?? 1280) <= 832;
  await expect(pane).toBeVisible({ visible: !mobile });
  if (mobile) await page.getByRole("button", { name: "Behind the scenes" }).click();
  await page.getByRole("button", { name: "My résumé" }).click();
  await expect(pane).toContainText("From résumé to evidence.");
  await page.getByRole("button", { name: "Sample run" }).click();
  await page.getByRole("button", { name: "Start a session", exact: true }).click();
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(pane).toContainText("What counts as proof?");
  await page.getByRole("button", { name: "Confirm profile and preferences" }).click();
  await page.getByLabel("What roles are you looking for?").fill("AI internships");
  await page.getByRole("button", { name: "Start search", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeVisible();
  await expect(pane).toContainText("What made the cut?");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeVisible();
  expect(calls.filter((call) => call === "POST /search-tasks")).toHaveLength(1);
  expect(calls.some((call) => call.includes("live_listings"))).toBe(false);
});
