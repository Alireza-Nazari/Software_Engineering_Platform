// Run from the repository root with Node 26. Uses only installed dependencies.
// Example sources stay in index.mdx; bundling and type checking happen in memory.
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import matter from "gray-matter";
import YAML from "yaml";
import ts from "typescript";
import { transform } from "sucrase";
import { build } from "vite";
import { chromium, expect, type Page } from "@playwright/test";
import { compile } from "@mdx-js/mdx";

const folder = dirname(fileURLToPath(import.meta.url));
const mdx = readFileSync(join(folder, "index.mdx"), "utf8");
const fences = [...mdx.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
  .map(m => ({ lang: m[1], meta: m[2], code: m[3].trimEnd() }));
const sources = new Map<string, string>();
for (const fence of fences.filter(f => f.lang === "tsx")) {
  const name = /title="([^"]+)"/.exec(fence.meta)?.[1];
  assert(name, "Every TSX fence must have a file title");
  sources.set(join(folder, name), fence.code);
}
const html = fences.find(f => /title="demo.html"/.test(f.meta))!.code;
// Expected assertions, not claimed transcripts. RUN-OUTSIDE runs produce transcripts.
const demos = ["minimal", "portal", "recovery", "workspace"];
const outputs = [
  "Editor remains available\nPreview unavailable.",
  "root: React ancestor clicks: 1\noverlay-root: Writing preview",
  "initial: Preview unavailable.\nreset before repair: Preview unavailable.\nrepair only: Preview unavailable.\nreset after repair: Preview ready.",
  "broken: Preview unavailable.\nrepaired: Preview: Kept draft\nclosed: draft=Kept draft; focus=Open preview",
];
const selectedDemo = process.argv.find(arg => arg.startsWith("--demo="))?.slice(7);
assert(!selectedDemo || demos.includes(selectedDemo), "Unknown demo");
await compile(matter(mdx).content);

const options: ts.CompilerOptions = {
  strict: true, noEmit: true, skipLibCheck: true,
  jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  esModuleInterop: true, types: ["react", "react-dom"],
};
const host = ts.createCompilerHost(options);
const baseRead = host.readFile.bind(host);
const baseExists = host.fileExists.bind(host);
host.readFile = file => sources.get(file) ?? baseRead(file);
host.fileExists = file => sources.has(file) || baseExists(file);
host.getSourceFile = (file, version) => {
  const source = host.readFile(file);
  return source === undefined ? undefined : ts.createSourceFile(file, source, version, true);
};
const program = ts.createProgram([...sources.keys()], options, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, {
  getCurrentDirectory: () => process.cwd(), getCanonicalFileName: f => f,
  getNewLine: () => "\n",
}));

async function bundle(entry: string): Promise<string> {
  const result = await build({
    configFile: false, root: folder, cacheDir: join(folder, ".verify-cache"),
    logLevel: "silent", publicDir: false,
    plugins: [{
      name: "lesson-fences",
      resolveId(source, importer) {
        const candidate = source.startsWith(".") && importer
          ? resolve(dirname(importer), source) : source;
        for (const name of [candidate, `${candidate}.tsx`]) {
          if (sources.has(name)) return name;
        }
      },
      load(id) {
        const code = sources.get(id);
        if (code !== undefined) {
          return transform(code, { transforms: ["typescript", "jsx"], production: true }).code;
        }
      },
    }],
    build: {
      write: false, minify: false,
      rollupOptions: { input: entry, output: { format: "iife" } },
    },
  });
  assert("output" in result);
  const chunk = result.output.find(item => item.type === "chunk");
  assert(chunk && chunk.type === "chunk");
  return chunk.code;
}
const code = await bundle(join(folder, "main.tsx"));

if (process.argv.includes("--serve")) {
  createServer((req, res) => {
    const script = req.url?.split("?")[0] === "/main.js";
    res.writeHead(200, { "Content-Type": script ? "text/javascript" : "text/html" });
    res.end(script ? code : html);
  }).listen(4179, "127.0.0.1", () => console.log("Lab: http://127.0.0.1:4179/"));
} else {
  const exercises = YAML.parse(readFileSync(join(folder, "exercises.yaml"), "utf8")).exercises;
  const python = spawnSync("python3", ["-I", "-c", `
import json, sys
for exercise in json.load(sys.stdin):
    if "tests" not in exercise:
        continue
    for variant in ("solution", "starter"):
        namespace = {}
        exec(exercise[variant], namespace)
        exec(exercise["tests"], namespace)
        tests = [fn for name, fn in namespace.items() if name.startswith("test_") and callable(fn)]
        assert tests, f'{exercise["id"]}: no tests discovered'
        failures = 0
        for test in tests:
            try:
                test()
            except AssertionError:
                failures += 1
        assert (failures == 0) if variant == "solution" else (failures > 0), (exercise["id"], variant)
        print(f'{exercise["id"]} {variant}: {len(tests) - failures}/{len(tests)} pass')
`], { input: JSON.stringify(exercises), encoding: "utf8" });
  assert.equal(python.status, 0, python.stderr);
  const staticOutput = `${python.stdout}MDX compilation, bundling, and strict TSX type check: PASS`;
  const shownStaticOutput = fences.find(f => f.lang === "output" && /title="Source checks"/.test(f.meta));
  assert(shownStaticOutput, "Include the observed static-check output in the lesson");
  assert.equal(staticOutput, shownStaticOutput.code, "Refresh the lesson's source-check transcript");
  console.log(staticOutput);
  if (process.argv.includes("--static")) process.exit(0);
  const temp = mkdtempSync(join(folder, ".browser-tmp-"));
  const oldTmp = process.env.TMPDIR;
  process.env.TMPDIR = temp;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    browser = await chromium.launch({ channel: "chrome", headless: true });
    console.log(`Browser: ${browser.version()}`);
    async function open(page: Page, demo: string) {
      await page.goto(`http://lesson.test/?demo=${demo}`);
    }
    async function verify(page: Page, print: boolean) {
      const observed: string[] = [];
      await open(page, "minimal");
      await expect(page.getByRole("alert")).toHaveText("Preview unavailable.");
      observed.push(`${await page.getByRole("heading").innerText()}\n${await page.getByRole("alert").innerText()}`);

      await open(page, "portal");
      await page.getByRole("button", { name: "Writing preview" }).click();
      await expect(page.locator("#root")).toHaveText("React ancestor clicks: 1");
      assert.equal(await page.locator("#root button").count(), 0);
      assert.equal(await page.locator("#overlay-root button").count(), 1);
      observed.push(`root: ${await page.locator("#root").innerText()}\noverlay-root: ${await page.locator("#overlay-root").innerText()}`);

      await open(page, "recovery");
      await expect(page.getByRole("alert")).toBeVisible();
      const recovery = [`initial: ${await page.getByRole("alert").innerText()}`];
      await page.getByRole("button", { name: "Reset view" }).click();
      await expect(page.getByRole("alert")).toBeVisible();
      recovery.push(`reset before repair: ${await page.getByRole("alert").innerText()}`);
      await page.getByRole("button", { name: "Repair data" }).click();
      await expect(page.getByRole("alert")).toBeVisible();
      recovery.push(`repair only: ${await page.getByRole("alert").innerText()}`);
      await page.getByRole("button", { name: "Reset view" }).click();
      await expect(page.locator("#root p")).toHaveText("Preview ready.");
      recovery.push(`reset after repair: ${await page.locator("#root p").innerText()}`);
      observed.push(recovery.join("\n"));

      await open(page, "workspace");
      await page.getByLabel("Draft").fill("Kept draft");
      await page.getByRole("button", { name: "Open preview" }).click();
      await expect(page.getByRole("button", { name: "Close preview" })).toBeFocused();
      await page.getByRole("button", { name: "Break preview" }).click();
      await expect(page.getByRole("alert")).toHaveText("Preview unavailable.");
      const workspace = [`broken: ${await page.getByRole("alert").innerText()}`];
      await expect(page.getByLabel("Draft")).toHaveValue("Kept draft");
      await page.getByRole("button", { name: "Repair preview" }).click();
      await expect(page.locator("#overlay-root p")).toHaveText("Preview: Kept draft");
      workspace.push(`repaired: ${await page.locator("#overlay-root p").innerText()}`);
      await page.getByRole("button", { name: "Close preview" }).click();
      await expect(page.getByRole("button", { name: "Open preview" })).toBeFocused();
      assert.equal(await page.locator("#overlay-root").innerText(), "");
      workspace.push(`closed: draft=${await page.getByLabel("Draft").inputValue()}; focus=${await page.locator(":focus").innerText()}`);
      observed.push(workspace.join("\n"));
      assert.deepEqual(observed, outputs);
      if (print) observed.forEach((value, index) => {
        if (!selectedDemo || selectedDemo === demos[index]) console.log(value);
      });

      // Also prove Close works during failure and the draft remains editable.
      await page.getByRole("button", { name: "Open preview" }).click();
      await page.getByRole("button", { name: "Break preview" }).click();
      await page.getByLabel("Draft").fill("Still editable");
      await page.getByRole("button", { name: "Close preview" }).click();
      await expect(page.getByLabel("Draft")).toHaveValue("Still editable");
      await expect(page.getByRole("button", { name: "Open preview" })).toBeFocused();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(overflow, false, "Demo must not overflow the viewport");
    }
    for (const width of [1440, 390]) {
      for (const colorScheme of ["light", "dark"] as const) {
        const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme });
        const errors: string[] = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.route("http://lesson.test/**", route => route.fulfill({
          contentType: route.request().url().endsWith("/main.js") ? "text/javascript" : "text/html",
          body: route.request().url().endsWith("/main.js") ? code : html,
        }));
        await verify(page, width === 1440 && colorScheme === "light");
        assert.deepEqual(errors, [], "No uncaught browser errors expected");
        console.log(`React demos: ${width}px ${colorScheme} PASS`);
        await page.close();
      }
    }
  } finally {
    await browser?.close();
    if (oldTmp === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = oldTmp;
    rmSync(temp, { recursive: true, force: true });
  }
  console.log("Browser behavior checks: PASS");
}
