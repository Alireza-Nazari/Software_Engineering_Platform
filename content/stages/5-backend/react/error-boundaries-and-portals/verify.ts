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
  const previous = sources.get(join(folder, name));
  if (previous !== undefined) assert.equal(fence.code, previous, `${name}: stepper must match the lab`);
  sources.set(join(folder, name), fence.code);
}
const html = fences.find(f => /title="demo.html"/.test(f.meta))!.code;
// Transcripts from the prior Chrome run, checked against both the lesson and live output.
const demos = ["minimal", "portal", "recovery", "workspace"];
const outputs = [
  "Editor remains available\nPreview unavailable.",
  "root: React ancestor clicks: 1\noverlay-root: Writing preview",
  "initial: Preview unavailable.\nreset before repair: Preview unavailable.\nrepair only: Preview unavailable.\nreset after repair: Preview ready.",
  "broken: Preview unavailable.\nrepaired: Preview: Kept draft\nclosed: draft=Kept draft; focus=Open preview",
];
const outputTitles = [
  "Minimal: visible text", "Portal: after one button click",
  "Recovery: repair and reset sequence", "Workspace: draft and focus survive",
];
for (const [index, title] of outputTitles.entries()) {
  const shown = fences.find(f => f.lang === "output" && f.meta.includes(`title="${title}"`));
  assert.equal(shown?.code, outputs[index], `Refresh the ${demos[index]} transcript`);
}
const browserSummary = [1440, 390].flatMap(width =>
  ["light", "dark"].map(scheme => `React demos: ${width}px ${scheme} PASS`)
).concat("Browser behavior checks: PASS").join("\n");
assert.equal(fences.find(f => f.lang === "output" && /title="Browser checks"/.test(f.meta))?.code,
  browserSummary, "Refresh the browser summary");
const quiz = YAML.parse(readFileSync(join(folder, "quiz.yaml"), "utf8")).questions;
assert.deepEqual([...new Set(quiz.map(q => q.type))].sort(), ["multiple", "output", "single", "true-false"]);
assert.equal(quiz.find(q => q.id === "portal-two-clicks").options.find(o => o.correct).text, "2");

// Additional executable checks for the reporting/effect claims. They use the real
// lesson components and can also run in an explicitly supplied temporary DOM emulator.
sources.set(join(folder, "RuntimeChecks.tsx"), `
import React, { useEffect, useLayoutEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Boundary } from "./Boundary";
import { createReportedRoot } from "./Reporting";
import PortalProbe from "./PortalProbe";
import Recovery from "./Recovery";
import Workspace from "./Workspace";

function check(value: unknown, message: string): void {
  if (!value) throw new Error(message);
}
function Broken(): ReactNode { throw new Error("Test failure"); }
const local: string[] = [];
function EffectProbe({ mode }: { mode: string }) {
  useLayoutEffect(() => {
    if (mode === "layout") throw new Error("Layout effect failure");
  }, [mode]);
  useEffect(() => {
    if (mode === "effect") throw new Error("Effect failure");
    if (mode === "timer") {
      const id = setTimeout(() => { throw new Error("Timer callback failure"); }, 0);
      return () => clearTimeout(id);
    }
    if (mode === "promise") {
      Promise.resolve().then(() => { throw new Error("Promise callback failure"); })
        .catch(() => local.push("promise"));
    }
  }, [mode]);
  return <p>Effect view ready.</p>;
}

async function run() {
  const host = document.createElement("div");
  document.body.insertBefore(host, document.getElementById("overlay-root"));
  const caught: unknown[] = [], uncaught: unknown[] = [];
  const root = createRoot(host, {
    onCaughtError(error, info) { check(info.componentStack, "Caught stack"); caught.push(error); },
    onUncaughtError(error, info) { check(info.componentStack, "Uncaught stack"); uncaught.push(error); },
  });
  const render = (child: ReactNode) => flushSync(() => root.render(child));
  const button = (name: string) => {
    const node = Array.from(host.querySelectorAll("button")).find(b => b.textContent === name);
    check(node, "Missing button: " + name);
    flushSync(() => node!.click());
  };
  const alert = () => host.querySelector('[role="alert"]')?.textContent;
  // Version-specific inspection of the same return links explained in the lesson.
  type Fiber = { type: unknown; return: Fiber | null; key: string | null; stateNode: Boundary };
  const fiberOf = (element: Element): Fiber => {
    const key = Object.keys(element).find(name => name.startsWith("__reactFiber$"));
    check(key, "React DOM 19.3 fiber attachment");
    return (element as unknown as Record<string, Fiber>)[key!];
  };
  const recoveryState = (broken: boolean, failed: boolean, key: string) => {
    let fiber: Fiber | null = fiberOf(host.querySelector("p")!);
    while (fiber && fiber.type !== Boundary) fiber = fiber.return;
    check(fiber, "Boundary on the paragraph's React parent chain");
    const boundary = fiber!.stateNode;
    const child = boundary.props.children;
    check(React.isValidElement<{ broken: boolean }>(child) && child.props.broken === broken,
      "Recovery.broken supplied to Preview");
    check(boundary.state.failed === failed && fiber!.key === key, "Stepper boundary state and key");
  };
  const globalErrors: string[] = [];
  const onError = (event: ErrorEvent) => { globalErrors.push(event.message); event.preventDefault(); };
  window.addEventListener("error", onError);
  try {
    render(<h1>Existing page</h1>);
    render(<Broken />);
    check(host.childNodes.length === 0 && uncaught.length === 1 && caught.length === 0,
      "No boundary must clear the root and call onUncaughtError");
    for (const mode of ["effect", "layout"]) {
      render(<Boundary key={mode}><EffectProbe mode={mode} /></Boundary>);
      check(alert() === "Preview unavailable.", mode + " body must reach Boundary");
    }
    check(caught.length === 2, "Effect bodies must use onCaughtError");
    for (const mode of ["timer", "promise"]) {
      render(<Boundary key={mode}><EffectProbe mode={mode} /></Boundary>);
      await new Promise(resolve => setTimeout(resolve, 20));
      check(!alert() && host.textContent === "Effect view ready.", mode + " must leave the view intact");
    }
    check(globalErrors.join() === "Timer callback failure", "Timer bypasses Boundary");
    check(local.join() === "promise" && caught.length === 2, "Promise needs local rejection handling");

    render(<PortalProbe />);
    const portalButton = document.querySelector<HTMLButtonElement>("body > #overlay-root > button");
    check(portalButton && !host.contains(portalButton), "Portal DOM destination");
    const parents: unknown[] = [];
    for (let fiber: Fiber | null = fiberOf(portalButton!); fiber; fiber = fiber.return) parents.push(fiber.type);
    check(parents.includes("main") && parents.includes(PortalProbe), "Portal return links retain React parents");
    flushSync(() => portalButton!.click());
    check(host.textContent === "React ancestor clicks: 1", "First portal click");
    flushSync(() => host.querySelector("p")!.click());
    check(host.textContent === "React ancestor clicks: 2", "Quiz: both clicks bubble to main");

    render(<Recovery />);
    check(alert() === "Preview unavailable.", "Initial failure");
    recoveryState(true, true, "0");
    button("Reset view");
    check(alert() === "Preview unavailable.", "Reset before repair fails again");
    recoveryState(true, true, "1");
    button("Repair data");
    check(alert() === "Preview unavailable.", "Repair alone keeps fallback");
    recoveryState(false, true, "1");
    button("Reset view");
    check(host.querySelector("p")?.textContent === "Preview ready.", "Reset after repair succeeds");
    recoveryState(false, false, "2");

    render(<Workspace />);
    button("Open preview");
    const close = document.querySelector<HTMLButtonElement>("#overlay-root button")!;
    check(document.activeElement === close, "autoFocus enters the portal");
    check(Boolean(host.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING),
      "Portal controls follow the editor in DOM order");
    flushSync(() => close.click());
    check(document.activeElement?.textContent === "Open preview", "Close restores focus");
  } finally {
    root.unmount(); host.remove(); window.removeEventListener("error", onError);
  }

  const reportHost = document.createElement("div");
  document.body.append(reportHost);
  const info: unknown[][] = [], errors: unknown[][] = [];
  const oldInfo = console.info, oldError = console.error;
  console.info = (...args) => { info.push(args); };
  console.error = (...args) => { errors.push(args); };
  const reported = createReportedRoot(reportHost);
  try {
    flushSync(() => reported.render(<Boundary><Broken /></Boundary>));
    check(info.some(args => args[0] === "Caught by boundary" && args[2] === true), "Reporting.tsx caught callback");
    flushSync(() => reported.render(<Broken />));
    check(info.some(args => args[0] === "Uncaught root failure" && args[2] === true), "Reporting.tsx uncaught callback");
  } finally { reported.unmount(); }
  const defaultRoot = createRoot(reportHost);
  try {
    flushSync(() => defaultRoot.render(<Boundary><Broken /></Boundary>));
    check(errors.length > 0, "Default caught-error reporting uses console.error");
  } finally {
    defaultRoot.unmount(); reportHost.remove(); console.info = oldInfo; console.error = oldError;
  }
  return "Root reporting, effect bodies/callbacks, portal quiz, recovery, and focus: PASS";
}
(globalThis as typeof globalThis & { lessonRuntimeChecks: typeof run }).lessonRuntimeChecks = run;
`);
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
const runtimeCode = await bundle(join(folder, "RuntimeChecks.tsx"));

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
  // Optional fallback for environments where Chrome cannot launch. Install a DOM
  // emulator only in a temporary directory; this does not test browser layout or Tab.
  const domModule = process.argv.find(arg => arg.startsWith("--dom-module="))?.slice(13);
  if (domModule) {
    const { JSDOM } = await import(domModule);
    const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
    try {
      dom.window.eval(runtimeCode);
      console.log(await dom.window.lessonRuntimeChecks());
      console.log("DOM emulation only; browser layout and Tab checks not run.");
    } finally { dom.window.close(); }
    process.exit(0);
  }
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
      await page.locator("#root p").click();
      await expect(page.locator("#root p")).toHaveText("React ancestor clicks: 2");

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
        assert.deepEqual(errors, [], "No uncaught errors in the four lab demos");
        await page.addScriptTag({ content: runtimeCode });
        const runtimeResult = await page.evaluate(async () => {
          const checks = (globalThis as typeof globalThis & { lessonRuntimeChecks: () => Promise<string> }).lessonRuntimeChecks;
          return checks();
        });
        assert(runtimeResult.endsWith(": PASS"));
        assert(errors.every(message => message === "Timer callback failure"),
          "Only the deliberate timer failure may reach the browser in the additional checks");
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
