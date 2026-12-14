import { expect, test } from "@playwright/test";
import { mockWorkspace } from "../../src/features/workspace/browser-test-support";

test("direct illustrative replay inspects exact evidence during API outage", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/**", async (route) => {
    requests.push(new URL(route.request().url()).pathname);
    await route.abort();
  });
  await page.goto("/demo?replay=fictional-python-intern");
  await expect(page.getByText("Illustrative walkthrough · Synthetic listings", { exact: true })).toBeVisible();
  const stage = page.getByRole("button", { name: /matching · stage started/ });
  await stage.focus();
  await stage.press("Enter");
  await expect(page.getByRole("status")).toContainText("Selected event 3");
  await page.getByRole("button", { name: /Inspect evidence · Python/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "Run evidence" });
  await expect(dialog.locator("mark")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("entering replay and returning preserves an unsubmitted private draft", async ({ page }) => {
  const calls = await mockWorkspace(page);
  await page.goto("/demo");
  await page.getByRole("button", { name: "Start a session", exact: true }).click();
  await page.getByRole("radio", { name: "Pasted text" }).check();
  await page.getByLabel("Name", { exact: true }).fill("Draft visitor");
  await page.getByRole("textbox", { name: "Résumé text", exact: true }).fill("Private test draft");
  const before = calls.length;
  await page.getByRole("link", { name: "Explore the illustrative walkthrough" }).click();
  await expect(page.getByText("Illustrative walkthrough · Synthetic listings", { exact: true })).toBeVisible();
  expect(calls).toHaveLength(before);
  await page.getByRole("link", { name: "Return to your workspace" }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Draft visitor");
  await expect(page.getByRole("textbox", { name: "Résumé text", exact: true })).toHaveValue("Private test draft");
  expect(calls.some((call) => call === "POST /profiles" || call === "POST /search-tasks")).toBe(false);
});
