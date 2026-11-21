/**
 * Browser verification for the exact examples embedded in index.mdx.
 * Requires repository dependencies, Node 26, npm, and installed Google Chrome.
 * Usage: node PATH/verify-browser.ts intermediate|advanced|debugging
 * The first run installs the lesson's pinned packages inside .verify/browser-check.
 * No global install, API credentials, or files outside the lesson are needed.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium, expect } from "@playwright/test";

const directory = dirname(fileURLToPath(import.meta.url));
const work = join(directory, ".verify", "browser-check");
mkdirSync(work, { recursive: true });
const text = readFileSync(join(directory, "index.mdx"), "utf8");
const fences = [...text.matchAll(/^```(\w+)[ \t]*([^\n]*)\n([\s\S]*?)^```/gm)]
  .map((match) => ({ lang: match[1], meta: match[2], code: match[3] }));
function code(lang: string, title: string): string {
  const fence = fences.find((item) => item.lang === lang && item.meta.includes(title));
  if (!fence) throw new Error(`Missing ${title} example`);
  return fence.code;
}
writeFileSync(join(work, "package.json"), code("json", "package.json"));
writeFileSync(join(work, "index.html"), code("html", "index.html"));
execFileSync("npm", ["install", "--prefix", work, "--cache", join(work, "npm-cache"),
  "--no-audit", "--no-fund", "--ignore-scripts"], { stdio: "pipe" });
const mode = process.argv[2] ?? "advanced";
assert.ok(["intermediate", "advanced", "debugging"].includes(mode), "Unknown check mode");
const original = code("tsx", mode === "advanced" ? "data, pending" : "nested screens");
writeFileSync(join(work, "app.tsx"), original);
const { createServer } = await import(pathToFileURL(join(work, "node_modules/vite/dist/node/index.js")).href);
const server = await createServer({ root: work, configFile: false, logLevel: "silent",
  server: { host: "127.0.0.1", port: 0 } });
await server.listen();
try {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const base = server.resolvedUrls.local[0];
    const visit = (path: string) => page.goto(new URL(path, base).href);
    const body = async () => (await page.locator("body").innerText()).trim().replace(/\n+/g, "; ");
    if (mode === "intermediate") {
      await visit("/projects/7");
      await expect(page.getByRole("heading", { name: "Project 7", exact: true })).toBeVisible();
      console.log(await body());
      await page.getByRole("link", { name: "All projects" }).click();
      await expect(page.getByText("Choose a project.", { exact: true })).toBeVisible();
      await page.goBack();
      await expect(page.getByRole("heading", { name: "Project 7", exact: true })).toBeVisible();
      console.log("PASS: link and Back");
    } else if (mode === "debugging") {
      writeFileSync(join(work, "app.tsx"), original.replace("<main><Outlet /></main>", "<main></main>"));
      await visit("/projects/7");
      await expect(page.getByRole("navigation", { name: "Projects" })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Project 7", exact: true })).toHaveCount(0);
      console.log(`before: ${await body()}`);
      console.log("missing detail heading: Project 7");
      writeFileSync(join(work, "app.tsx"), original);
      await page.reload();
      await expect(page.getByRole("heading", { name: "Project 7", exact: true })).toBeVisible();
      console.log(`after: ${await body()}`);
    } else {
      for (const [path, expected] of [
        ["/projects/7", "Garden planner"], ["/projects/8", "Reading tracker"],
        ["/projects/99", "404: Project not found"], ["/projects/oops", "400: Invalid project ID"],
        ["/projects/7/unknown", "Page not found."]
      ]) {
        await visit(path);
        await expect(page.locator("main")).toContainText(expected);
        await expect(page.getByRole("navigation", { name: "Projects" })).toBeVisible();
        console.log(`${path} => ${(await page.locator("main").innerText()).replace(/\n+/g, "; ")}`);
      }
      await visit("/projects");
      await page.getByRole("link", { name: "Project 7", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Garden planner" })).toBeVisible();
      await page.getByRole("link", { name: "Back to projects" }).click();
      await expect(page.getByText("Choose a project.", { exact: true })).toBeVisible();
      await page.goBack();
      await expect(page.getByRole("heading", { name: "Garden planner" })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: "Garden planner" })).toBeVisible();
      console.log("PASS: links, relative parent link, Back, and direct reload");
    }
    assert.deepEqual(errors, [], "Unexpected browser errors");
  } finally { await browser.close(); }
} finally { await server.close(); }
