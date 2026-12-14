import { resolve } from "node:path";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "../setup/browser";

let fixtureHTML: string;
test.beforeAll(async () => {
  // Bundle real components entirely in memory. No application route, persistent
  // fixture server, public activation parameter, or generated source file exists.
  const result = await build({
    configFile: false, envDir: false, publicDir: false, root: process.cwd(),
    plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: { write: false, minify: false, lib: { entry: resolve("src/components/ui/primitives-showcase.test-support.tsx"), name: "PrimitiveTestFixture", formats: ["iife"] } },
  });
  const outputs = Array.isArray(result) ? result : [result];
  let script = ""; let styles = "";
  for (const output of outputs) {
    if (!("output" in output)) throw new Error("Unexpected watch-mode build");
    for (const item of output.output) {
      if (item.type === "chunk") script += item.code;
      else if (item.fileName.endsWith(".css")) styles += typeof item.source === "string" ? item.source : Buffer.from(item.source).toString("utf8");
    }
  }
  if (!script || !styles) throw new Error("The test showcase bundle is incomplete.");
  fixtureHTML = `<!doctype html><html lang="en" style="background:#100c18;color:#f4efff;color-scheme:dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>F04 private test showcase</title><style>${styles}</style></head><body><div id="primitive-test-root"></div><script>${script.replaceAll("</script", "<\\/script")}</script></body></html>`;
});
async function showcase(page: Page) {
  await page.route("http://127.0.0.1:3100/", (route) => route.fulfill({ contentType: "text/html", body: fixtureHTML }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Test-only primitive showcase" })).toBeVisible();
}
async function expectSafeFocus(page: Page) {
  expect(await page.evaluate(() => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) return false;
    return !active.closest("[inert], [hidden], dialog:not([open])") && getComputedStyle(active).visibility !== "hidden" && active.getClientRects().length > 0;
  })).toBe(true);
}

test("the showcase cannot be activated on a production route", async ({ page }) => {
  await page.goto("/?__f04_showcase=1");
  await expect(page.getByRole("heading", { name: "CareerMatch", exact: true })).toBeVisible();
  await expect(page.locator("#primitive-test-root")).toHaveCount(0);
});
test("fields, toggles, states and disclosures are accessible @a11y", async ({ page }, info) => {
  await showcase(page);
  const name = page.getByRole("textbox", { name: "Example name" });
  await expect(name).toHaveAccessibleDescription("A descriptive hint. Example validation message.");
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await name.fill("Synthetic example");
  const toggle = page.getByRole("switch", { name: "Example setting" });
  await toggle.focus(); await page.keyboard.press("Space"); await expect(toggle).toBeChecked();
  await page.getByRole("checkbox", { name: "Example consent" }).check();
  await page.getByRole("combobox", { name: "Example choice" }).selectOption("two");
  await page.getByText("Example details", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Detail action" })).toBeVisible();
  await page.getByRole("button", { name: "Toggle pending" }).click();
  await expect(page.getByRole("button", { name: "Saving example…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Disabled example" })).toBeDisabled();
  await expect(page.getByText("Saved example count: 0")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("primitives.png"), fullPage: true });
});
test("tags support touch removal, deduplication, two-step Backspace and IME", async ({ page, isMobile }) => {
  await showcase(page); const input = page.getByRole("textbox", { name: "Example skills" });
  await input.fill(" python "); await input.press("Enter");
  await expect(page.getByRole("button", { name: "Remove Python" })).toHaveCount(1);
  await input.fill("日本語");
  await input.dispatchEvent("compositionstart");
  await input.dispatchEvent("keydown", { key: "Enter", code: "Enter", isComposing: true, bubbles: true });
  await expect(page.getByRole("button", { name: "Remove 日本語" })).toHaveCount(0);
  await input.dispatchEvent("compositionend"); await input.press("Enter");
  await expect(page.getByRole("button", { name: "Remove 日本語" })).toBeVisible();
  await input.press("Backspace");
  await expect(page.getByRole("button", { name: "Remove 日本語" })).toBeFocused();
  await page.keyboard.press("Backspace"); await expect(input).toBeFocused();
  await expect(page.getByRole("button", { name: "Remove 日本語" })).toHaveCount(0);
  const remove = page.getByRole("button", { name: "Remove Python" });
  if (isMobile) await remove.tap(); else await remove.click();
  await expect(input).toBeFocused(); await expect(page.getByRole("button", { name: "Remove Python" })).toHaveCount(0);
});
test("modal traps keyboard focus and restores exact scroll styles after repeated close", async ({ page }) => {
  await showcase(page);
  await page.evaluate(() => { document.body.style.overflow = "clip"; document.body.style.paddingRight = "7px"; });
  const trigger = page.getByRole("button", { name: "Open example dialog" });
  for (let cycle = 0; cycle < 3; cycle++) {
    await trigger.click(); const dialog = page.getByRole("dialog", { name: "Example dialog", exact: true });
    await expect(dialog).toBeVisible(); await expect(dialog.getByRole("heading", { name: "Example dialog" })).toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press(i % 2 ? "Shift+Tab" : "Tab");
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await expectSafeFocus(page);
    }
    if (cycle === 2) await dialog.getByRole("button", { name: "Native form close" }).click();
    else if (cycle % 2) await dialog.getByRole("button", { name: "Close Example dialog", exact: true }).click();
    else await page.keyboard.press("Escape");
    await expect(page.locator("dialog")).toHaveCount(0); await expect(trigger).toBeFocused(); await expectSafeFocus(page);
    expect(await page.evaluate(() => ({ overflow: document.body.style.overflow, padding: document.body.style.paddingRight }))).toEqual({ overflow: "clip", padding: "7px" });
  }
});
test("Escape during entry cleans up presence without exposing background focus", async ({ page }) => {
  await showcase(page); await page.getByRole("button", { name: "Open example dialog" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Example dialog", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open example dialog" })).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await page.getByRole("button", { name: "Open example dialog" }).click();
  await expect(page.getByRole("dialog", { name: "Example dialog", exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("f04-test-unmount")));
  await expect(page.locator("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});
test("long sheet content scrolls and accepts file drops without drag dismissal", async ({ page, context, browserName, isMobile }) => {
  await showcase(page); await page.getByRole("button", { name: "Open example sheet" }).click();
  const sheet = page.getByRole("dialog", { name: "Example sheet", exact: true });
  const transfer = await page.evaluateHandle(() => { const data = new DataTransfer(); data.items.add(new File(["synthetic"], "example.txt", { type: "text/plain" })); return data; });
  await page.getByTestId("file-drop").dispatchEvent("drop", { dataTransfer: transfer });
  await transfer.dispose(); await expect(sheet.getByRole("status")).toHaveText("1 synthetic file received");
  const bounds = await sheet.boundingBox(); expect(bounds).not.toBeNull();
  if (isMobile && browserName === "chromium") {
    const cdp = await context.newCDPSession(page);
    const x = bounds!.x + bounds!.width / 2; const y = Math.min(bounds!.y + bounds!.height - 80, 650);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 6; step++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 45 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await cdp.detach();
  } else { await sheet.hover(); await page.mouse.wheel(0, 500); }
  await expect.poll(() => sheet.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(sheet).toBeVisible(); expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");
  await page.keyboard.press("Escape"); await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open example sheet" })).toBeFocused();
});
test("popover Escape, outside click and repeated open keep focus usable", async ({ page }) => {
  await showcase(page); const trigger = page.getByRole("button", { name: "Example options", exact: true });
  await trigger.click(); const popup = page.getByRole("dialog", { name: "Example options", exact: true });
  await expect(popup).toBeVisible(); await expect(page.getByRole("textbox", { name: "Popover note" })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(trigger).toBeFocused();
  await expect(popup).toHaveCount(0); await expectSafeFocus(page);
  await trigger.click(); await page.getByRole("button", { name: "After popover" }).click();
  await expect(popup).toHaveCount(0); await expect(page.getByRole("button", { name: "After popover" })).toBeFocused();
  await trigger.click(); await popup.getByRole("button", { name: "Close Example options" }).click();
  await expect(popup).toHaveCount(0); await expect(trigger).toBeFocused();
});
test("reduced motion disables animation and still performs all close cleanup", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); await showcase(page);
  await page.getByRole("button", { name: "Open example dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Example dialog", exact: true });
  expect(await dialog.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  expect(await page.locator(".ui-skeleton-line").first().evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open example dialog" })).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});
test("320px layouts and table keyboard scrolling avoid document overflow @a11y", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 }); await showcase(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const region = page.getByRole("region", { name: "Example data" }); await region.focus(); await page.keyboard.press("ArrowRight");
  await expect.poll(() => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Open example dialog" }).click();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press("Escape"); await expect(page.locator("dialog")).toHaveCount(0);
});
