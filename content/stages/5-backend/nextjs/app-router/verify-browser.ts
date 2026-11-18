// Run from the academy repository with the example running on port 3100.
// Optionally pass --lesson=URL for an academy preview; screenshots stay in this lesson.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const directory = dirname(fileURLToPath(import.meta.url));
const baseUrl = process.env.APP_ROUTER_URL ?? "http://127.0.0.1:3100";
const artifacts = resolve(directory, ".checks");
mkdirSync(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(new URL("/books", baseUrl).href, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Books", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "Reading note", exact: true }).fill("compare maps");
  // Keeping the same document and section node distinguishes client navigation from reload.
  await page.locator("header").evaluate((element) => element.setAttribute("data-probe", "root"));
  await page.getByRole("region", { name: "Book catalog" }).evaluate((element) => element.setAttribute("data-probe", "catalog"));
  await page.getByRole("link", { name: "Moon Atlas", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Moon Atlas", exact: true })).toBeVisible();
  await expect(page.locator('[data-probe="root"]')).toHaveCount(1);
  await expect(page.locator('[data-probe="catalog"]')).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Reading note", exact: true })).toHaveValue("compare maps");
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Reading note", exact: true })).toHaveValue("");
  await page.locator("header").evaluate((element) => element.setAttribute("data-probe", "root"));
  await page.getByRole("navigation", { name: "Main", exact: true }).getByRole("link", { name: "Help", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Help home", exact: true })).toBeVisible();
  await expect(page.getByText("Catalog shelf", { exact: true })).toHaveCount(0);
  await expect(page.locator('[data-probe="root"]')).toHaveCount(1);
  for (const path of ["/missing", "/books/unknown", "/books/_data/books"]) {
    await page.goto(new URL(path, baseUrl).href);
    await expect(page.getByRole("heading", { name: "Page not found", exact: true })).toBeVisible();
  }
  assert.deepEqual(errors, []);
  console.log("Example browser checks passed: navigation, retained layouts, missing-page UI");

  const lessonUrl = process.argv.find((arg) => arg.startsWith("--lesson="))?.slice("--lesson=".length);
  if (lessonUrl) {
    for (const width of [1440, 390]) {
      for (const theme of ["light", "dark"] as const) {
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(lessonUrl);
        await page.evaluate((value) => {
          document.documentElement.setAttribute("data-theme", value);
          window.dispatchEvent(new Event("sea:prefs-change"));
        }, theme);
        await expect(page.getByRole("heading", { name: "File-based routing with the App Router", exact: true })).toBeVisible();
        const diagrams = page.locator("[data-mermaid]");
        await expect(diagrams).toHaveCount(8);
        for (const diagram of await diagrams.all()) {
          if (!(await diagram.isVisible())) continue; // Other Stepper panels start hidden.
          await diagram.scrollIntoViewIfNeeded();
          await expect(diagram).toHaveAttribute("data-state", "ready", { timeout: 30000 });
        }
        const stepper = page.locator("[data-stepper]");
        await expect(stepper.locator("[data-stepper-count]")).toHaveText("Step 1 of 3");
        await stepper.getByRole("button", { name: "Next", exact: true }).click();
        await expect(stepper.locator("[data-stepper-count]")).toHaveText("Step 2 of 3");
        await expect(stepper.locator('[data-step]:not([data-hidden]) [data-mermaid]')).toHaveAttribute("data-state", "ready", { timeout: 30000 });
        await stepper.getByRole("button", { name: "Next", exact: true }).click();
        await expect(stepper.locator("[data-stepper-count]")).toHaveText("Step 3 of 3");
        await expect(stepper.locator('[data-step]:not([data-hidden]) [data-mermaid]')).toHaveAttribute("data-state", "ready", { timeout: 30000 });
        const cell = page.locator('.runnable[data-lang="ts"]');
        await cell.getByRole("button", { name: /^Run/ }).click();
        await expect(cell.getByText("Matches expected", { exact: true })).toBeVisible({ timeout: 30000 });
        const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
        assert.ok(fits, `Horizontal page overflow at ${width}px, ${theme}`);
        await page.screenshot({ path: resolve(artifacts, `lesson-${width}-${theme}.png`), fullPage: true });
      }
    }
    assert.deepEqual(errors, []);
    console.log("Lesson viewport checks passed; review the four screenshots in .checks");
  }
} finally {
  await browser.close();
}
