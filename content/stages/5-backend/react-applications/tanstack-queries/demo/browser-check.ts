import { chromium, expect } from "@playwright/test";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";
import { mkdirSync, rmSync } from "node:fs";

const root = fileURLToPath(new URL(".", import.meta.url));
const profile = fileURLToPath(new URL(".browser-check", import.meta.url));
const server = await createServer({
  root,
  server: { host: "127.0.0.1", port: 5178, strictPort: true },
});
await server.listen();
mkdirSync(profile, { recursive: true });
try {
  // Requires a local Google Chrome installation; it does not download a browser.
  const context = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: true });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("http://127.0.0.1:5178/");
    const statusSelect = page.locator("label", { hasText: "Status" }).locator("select");
    const projectSelect = page.locator("label", { hasText: "Project" }).locator("select");
    await page.getByRole("status").filter({ hasText: "Loading issues" }).waitFor();
    await page.getByText("Fix login", { exact: true }).waitFor();
    await statusSelect.selectOption("closed");
    await page.getByText("Write docs", { exact: true }).waitFor();
    const calls = () => page.evaluate(async () => {
      const modulePath = "/fixture.ts";
      return (await import(modulePath)).fixture.calls as number;
    });
    const beforeRevisit = await calls();
    await statusSelect.selectOption("open");
    await page.getByText("Fix login", { exact: true }).waitFor();
    if (await calls() !== beforeRevisit) throw new Error("Fresh revisit fetched again");
    await page.getByLabel("Fail fixture requests").check();
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await page.getByText("Updating issues", { exact: true }).waitFor();
    await page.getByText("Fix login", { exact: true }).waitFor();
    await page.getByRole("alert").filter({ hasText: "Update failed: HTTP 503. Showing saved data." }).waitFor();
    await expect(page.getByText("Fix login", { exact: true })).toBeVisible();
    await projectSelect.selectOption("8");
    await page.getByRole("alert").filter({ hasText: "Could not load: HTTP 503" }).waitFor();
    await page.getByLabel("Fail fixture requests").uncheck();
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await page.getByText("No issues found", { exact: true }).waitFor();
    await page.getByLabel("Fail fixture requests").check();
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: "Update failed: HTTP 503. Showing saved data." }).waitFor();
    await expect(page.getByText("No issues found", { exact: true })).toBeVisible();
    await page.getByLabel("Fail fixture requests").uncheck();
    await projectSelect.selectOption("7");
    await page.getByRole("button", { name: "Refresh", exact: true }).click();
    await page.getByText("Fix login", { exact: true }).waitFor();
    await expect(page.getByRole("button", { name: "Refresh", exact: true })).toBeEnabled();
    const beforeRemount = await calls();
    await page.getByRole("button", { name: "Hide list" }).click();
    await page.getByRole("button", { name: "Show list" }).click();
    await page.getByText("Fix login", { exact: true }).waitFor();
    if (await calls() !== beforeRemount) throw new Error("Fresh remount fetched again");
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
        if (!fits) throw new Error(`Page overflow at ${width}px in ${colorScheme}`);
      }
    }
    if (errors.length) throw new Error(errors.join("\n"));
    console.log("Browser checks passed: loading, filters, cached revisit, refresh failure, initial failure, recovery, empty data, remount, and widths.");
  } finally {
    await context.close();
  }
} finally {
  await server.close();
  rmSync(profile, { recursive: true, force: true });
}
