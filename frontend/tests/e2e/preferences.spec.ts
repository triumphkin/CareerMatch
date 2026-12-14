import { test, expect } from "@playwright/test";
import { mockWorkspace } from "../../src/features/workspace/browser-test-support";

test("office requirements accept a canonical alias and retain unsupported entries", async ({ page }) => {
  await mockWorkspace(page);
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start a session", exact: true }).click();
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await page.getByLabel("hybrid", { exact: true }).check();
  await page.getByRole("button", { name: "Confirm profile and preferences" }).click();
  const preferences = page.locator("form").filter({
    has: page.getByRole("button", { name: "Confirm profile and preferences" }),
  });
  await expect(preferences.getByRole("alert")).toHaveText(/Choose at least one office city/);
  await page.getByLabel("Add an office city").fill("Bangalore");
  await page.getByRole("button", { name: "Add city", exact: true }).click();
  await expect(page.getByLabel("Bengaluru", { exact: true })).toBeChecked();
  await page.getByLabel("Add an office city").fill("Unsupported place");
  await page.getByRole("button", { name: "Add city", exact: true }).click();
  await expect(page.getByLabel("Add an office city")).toHaveValue("Unsupported place");
});
