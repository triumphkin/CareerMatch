import { test, expect } from "@playwright/test";
import { mockWorkspace } from "../../src/features/workspace/browser-test-support";

test("sample creation exposes exact evidence and a real preview", async ({ page }) => {
  const calls = await mockWorkspace(page);
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start a session", exact: true }).click();
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Review evidence for/ })).toBeVisible();
  await expect(page.getByText("Fictional sample text only.", { exact: false })).toBeVisible();
  await expect(page.getByLabel("Python", { exact: true })).toBeChecked();
  await page.getByLabel("Python", { exact: true }).uncheck();
  expect(calls.filter((call) => call === "POST /profiles/sample")).toHaveLength(1);
});
