import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { test, expect } from "../setup/browser";

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const header = await page.locator(".site-header").boundingBox();
  const main = await page.locator("main").boundingBox();
  expect(header).not.toBeNull();
  expect(main).not.toBeNull();
  expect(main!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
}

async function addControlFixture(page: Page) {
  // Browser-only visual fixture; no control, route, mock API, or public switch is
  // added to the product. It exercises the same stylesheet as the real shell.
  await page.evaluate(() => {
    const fixture = document.createElement("section");
    fixture.id = "theme-controls";
    fixture.innerHTML = `<h2>Theme test controls</h2>
      <fieldset><legend>Native controls</legend>
      <label for="theme-email">Example email</label><input id="theme-email" autocomplete="email" type="email" placeholder="name@example.invalid">
      <label for="theme-choice">Example select</label><select id="theme-choice"><option value="one">One</option><option value="two">Two</option></select>
      <label for="theme-notes">Example notes</label><textarea id="theme-notes" placeholder="Synthetic visual fixture only"></textarea>
      <label><input type="checkbox"> Example checkbox</label>
      <button type="button">Example button</button> <button disabled type="button">Disabled button</button></fieldset>
      <p id="selection-example">Selection remains readable.</p>
      <pre tabindex="0" aria-label="Scrollable code"><code>const example = "${"long-content-".repeat(15)}";</code></pre>
      <table><caption>Example table</caption><thead><tr><th scope="col">Field</th><th scope="col">Value</th></tr></thead><tbody><tr><th scope="row">Long text</th><td>${"unbroken".repeat(30)}</td></tr></tbody></table>`;
    document.querySelector("main")!.append(fixture);
  });
}

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`shell reflows at ${width}px @a11y`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/demo");
    await expect(page.getByRole("heading", { name: "Try CareerMatch" })).toBeVisible();
    await expect(page.locator(".site-header").getByRole("link", { name: "Try V1", exact: true })).toHaveAttribute("aria-current", "page");
    await expectNoOverflow(page);
    expect(await page.locator(".site-header").evaluate((element) => getComputedStyle(element).position)).toBe("static");
    expect(await page.locator('meta[name="viewport"]').getAttribute("content")).toContain("viewport-fit=cover");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({ path: info.outputPath(`shell-${width}.png`), fullPage: true });
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`light tokens override ${colorScheme} browser preference`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const colors = await page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      scheme: getComputedStyle(document.documentElement).colorScheme,
      text: getComputedStyle(document.body).color,
    }));
    expect(colors).toEqual({ background: "rgb(255, 255, 255)", scheme: "light", text: "rgb(18, 21, 16)" });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => [...document.fonts].some((font) => font.family === "Inter Variable" && font.status === "loaded"))).toBe(true);
  });
}

test.describe("server-rendered shell", () => {
  test.use({ javaScriptEnabled: false });
  test("stays light and navigable before hydration", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/about");
    await expect(page).toHaveTitle("About & résumé | CareerMatch");
    await expect(page.locator("head title")).toHaveCount(1);
    await expect(page.locator(".site-header").getByRole("link", { name: "About & résumé" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "About & résumé" })).toBeVisible();
    await page.locator("summary").click();
    await expect(page.locator("details")).not.toHaveAttribute("open");
    await page.locator("summary").click();
    await page.locator(".site-header").getByRole("link", { name: "Evaluation", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Do specialized agents improve quality enough to justify their cost and latency?" })).toBeVisible();
    await expectNoOverflow(page);
  });
  test("initial HTML has a light canvas even if CSS fails to load", async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.route("**/*.css*", (route) => route.abort("failed"));
    await page.goto("/");
    expect(await page.evaluate(() => ({
      background: getComputedStyle(document.documentElement).backgroundColor,
      color: getComputedStyle(document.documentElement).color,
      scheme: getComputedStyle(document.documentElement).colorScheme,
    }))).toEqual({ background: "rgb(255, 255, 255)", color: "rgb(18, 21, 16)", scheme: "light" });
    await expect(page.getByRole("heading", { name: "Worth applying for?", exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath("initial-html-no-css.png") });
  });
});

test("mobile menu restores keyboard focus and survives a wide resize", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  const menu = page.locator("summary");
  await menu.focus();
  await expect(page.locator("details")).not.toHaveAttribute("open");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.locator(".site-header").getByRole("link", { name: "Overview", exact: true })).toBeFocused();
  expect(await page.locator(".site-header").getByRole("link", { name: "Overview", exact: true }).evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
  await page.keyboard.press("Escape");
  await expect(page.locator("details")).not.toHaveAttribute("open");
  await expect(menu).toBeFocused();
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(page.locator(".site-header").getByRole("link", { name: "Overview", exact: true })).toBeVisible();
  await expectNoOverflow(page);
});

test("active URL, titles and the stable root shell survive navigation and refresh", async ({ page }) => {
  await page.goto("/");
  await page.locator(".site-header").evaluate((header) => header.setAttribute("data-lifetime-probe", "preserved"));
  for (const [label, path] of [["Try V1", "/demo"], ["Evaluation", "/evaluation"], ["About & résumé", "/about"]] as const) {
    const menu = page.locator(".page-menu");
    if (await menu.locator("summary").isVisible() && !(await menu.evaluate(el => el.hasAttribute("open")))) await menu.locator("summary").click();
    await page.locator(".site-header").getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(page.locator(".site-header").getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveTitle(`${path === "/demo" ? "Try CareerMatch" : label} | CareerMatch`);
    await expect(page.locator("head title")).toHaveCount(1);
    await expect(page.locator(".site-header")).toHaveAttribute("data-lifetime-probe", "preserved");
  }
  await page.reload();
  await expect(page.locator(".site-header").getByRole("link", { name: "About & résumé", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle("About & résumé | CareerMatch");
  await page.getByRole("link", { name: "Skip to main content" }).click();
  await expect(page.locator("main")).toBeFocused();
});

test("native controls, autofill colors, code and tables remain readable @a11y", async ({ page, context }, info) => {
  await page.setViewportSize({ width: 390, height: 1100 });
  await page.goto("/");
  await addControlFixture(page);
  await page.getByLabel("Example email").fill("example@example.invalid");
  await page.getByLabel("Example select").selectOption("two");
  await expect(page.getByLabel("Example select")).toHaveValue("two");
  await page.getByLabel("Example checkbox").check();
  await expect(page.getByLabel("Example checkbox")).toBeChecked();
  const cdp = await context.newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#theme-email" });
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["autofill"] });
  expect(await page.getByLabel("Example email").evaluate((element) => getComputedStyle(element).webkitTextFillColor)).toBe("rgb(18, 21, 16)");
  expect(await page.locator("#selection-example").evaluate((element) => getComputedStyle(element, "::selection").backgroundColor)).toBe("rgb(217, 233, 182)");
  await expectNoOverflow(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({ path: info.outputPath("native-controls.png"), fullPage: true });
  await cdp.detach();
});

test("forced colors preserve native controls, active route and focus", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 1100 });
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  await addControlFixture(page);
  await page.getByLabel("Example email").focus();
  expect(await page.getByLabel("Example email").evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
  expect(await page.locator(".site-header").getByRole("link", { name: "For job seekers", exact: true }).evaluate((element) => getComputedStyle(element).textDecorationLine)).toContain("underline");
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  await expectNoOverflow(page);
  await page.screenshot({ path: info.outputPath("forced-colors.png"), fullPage: true });
});

test("200 percent text zoom and layout zoom reflow without overlap", async ({ page }, info) => {
  await page.setViewportSize({ width: 640, height: 1000 });
  await page.goto("/about");
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expectNoOverflow(page);
  await page.screenshot({ path: info.outputPath("text-zoom-200.png"), fullPage: true });
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; document.body.style.zoom = "2"; });
  await expectNoOverflow(page);
  await page.screenshot({ path: info.outputPath("layout-zoom-200.png"), fullPage: true });
});
