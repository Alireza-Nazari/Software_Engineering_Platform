/**
 * Run with Node 26 and the repository's dependencies installed.
 * Extracts the lesson's actual fences; generated files stay in .verify.
 * npm install/build and the dev server use the pinned lesson dependencies.
 * Memory routing and HTML rendering verify behavior without claiming browser checks.
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { once } from "node:events";
import { transform } from "sucrase";
import YAML from "yaml";

const directory = dirname(fileURLToPath(import.meta.url));
const work = join(directory, ".verify", "examples");
mkdirSync(work, { recursive: true });
const lesson = readFileSync(join(directory, "index.mdx"), "utf8");
const fences = [...lesson.matchAll(/^```(\w+)[ \t]*([^\n]*)\n([\s\S]*?)^```/gm)]
  .map((m) => ({ lang: m[1], meta: m[2], code: m[3] }));
function code(lang: string, title: string): string {
  const fence = fences.find((f) => f.lang === lang && f.meta.includes(title));
  assert.ok(fence, `Missing ${title}`);
  return fence.code;
}
function run(file: string, source: string): string {
  writeFileSync(join(work, file), source);
  return execFileSync(process.execPath, [file], { cwd: work, encoding: "utf8" }).trim();
}
function record(name: string, output: string): void {
  writeFileSync(join(work, `${name}.txt`), `${output}\n`);
  console.log(`${name}:\n${output}`);
}
writeFileSync(join(work, "package.json"), code("json", "package.json"));
writeFileSync(join(work, "index.html"), code("html", "index.html"));
const env = { ...process.env, npm_config_cache: join(directory, ".verify", "browser-check", "npm-cache"),
  npm_config_update_notifier: "false", NO_COLOR: "1" };
record("install", execFileSync("npm", ["install", "--no-audit", "--no-fund", "--prefer-offline"],
  { cwd: work, env, encoding: "utf8", stdio: "pipe", timeout: 120000 }).trim());

let count = 0;
for (const [i, fence] of fences.entries()) {
  if (fence.lang !== "ts") continue;
  const filename = /title="([\w-]+\.ts)"/.exec(fence.meta)?.[1] ?? "validate.ts";
  const output = run(filename, fence.code);
  const shown = fences[i + (fences[i + 1]?.lang === "bash" ? 2 : 1)];
  assert.equal(shown?.lang, "output", `${filename} needs output`);
  assert.equal(output, shown.code.trim(), `${filename}: displayed output differs`);
  record(filename, output);
  count++;
}
const exercises = YAML.parse(readFileSync(join(directory, "exercises.yaml"), "utf8")).exercises;
for (const exercise of exercises) {
  for (const match of exercise.prompt.matchAll(/```ts\n([\s\S]*?)```/g)) {
    assert.equal(run(`${exercise.id}.ts`, match[1]), "projects");
    count++;
  }
}
for (const question of YAML.parse(readFileSync(join(directory, "quiz.yaml"), "utf8")).questions) {
  if (question.type !== "output") continue;
  assert.equal(run(`${question.id}.ts`, question.code), question.options.find((o) => o.correct).text);
  count++;
}
console.log(`PASS: ${count} terminal, exercise-reading, and quiz snippets`);

// Run both original TSX entry points through the production build.
for (const [name, title] of [["intermediate", "nested screens"], ["advanced", "data, pending"]]) {
  writeFileSync(join(work, "app.tsx"), code("tsx", title));
  record(`build-${name}`, execFileSync("npm", ["run", "build"], { cwd: work, env, encoding: "utf8" }).trim());
}

// Run the displayed dev command and check actual document and module responses.
const dev = spawn("npm", ["run", "dev"], { cwd: work, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
let log = "";
let failure = "";
dev.stdout.on("data", (chunk) => { log += chunk; });
dev.stderr.on("data", (chunk) => { failure += chunk; });
try {
  const deadline = Date.now() + 15000;
  while (!/http:\/\/127\.0\.0\.1:\d+\//.test(log)) {
    assert.equal(dev.exitCode, null, failure);
    assert.ok(Date.now() < deadline, `Dev server timed out: ${failure}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const base = log.match(/http:\/\/127\.0\.0\.1:\d+\//)![0];
  const document = await fetch(new URL("/projects/7", base));
  assert.equal(document.status, 200);
  assert.match(await document.text(), /src="\/app.tsx"/);
  const module = await fetch(new URL("/app.tsx", base));
  assert.equal(module.status, 200);
  assert.match(await module.text(), /createBrowserRouter/);
  record("dev", log.trim());
  console.log("PASS: dev server serves direct-entry HTML and transformed TSX");
} finally {
  const exited = once(dev, "exit");
  process.kill(-dev.pid!, "SIGTERM");
  await exited;
}

// Keep the exact components and route definitions. Replace only the DOM mount
// and browser history adapter, so these are explicitly Node rendering checks.
const { default: React } = await import(pathToFileURL(join(work, "node_modules/react/index.js")).href);
const { renderToStaticMarkup } = await import(pathToFileURL(join(work, "node_modules/react-dom/server.node.js")).href);
const rr = await import(pathToFileURL(join(work, "node_modules/react-router/dist/development/index.mjs")).href);
async function app(title: string, missingOutlet = false) {
  let source = code("tsx", title).replace("createBrowserRouter,", "createMemoryRouter,")
    .replace("const router = createBrowserRouter([", "const routes = [")
    .replace(/\]\);\nconst root =[\s\S]*$/, "];\nexport { routes };\n");
  if (missingOutlet) source = source.replace("<main><Outlet /></main>", "<main></main>");
  const file = join(work, `${title === "nested screens" ? "intermediate" : "advanced"}${missingOutlet ? "-bug" : ""}.mjs`);
  writeFileSync(file, transform(source, { transforms: ["typescript", "jsx"], production: true }).code);
  return (await import(pathToFileURL(file).href)).routes;
}
async function ready(router) {
  if (router.state.initialized) return;
  await new Promise<void>((resolve) => {
    const unsubscribe = router.subscribe((state) => {
      if (state.initialized) { unsubscribe(); resolve(); }
    });
  });
}
const render = (router) => renderToStaticMarkup(React.createElement(rr.RouterProvider, { router }));
for (const missingOutlet of [false, true]) {
  const router = rr.createMemoryRouter(await app("nested screens", missingOutlet), { initialEntries: ["/projects/7"] });
  try {
    assert.equal(router.state.matches.at(-1).params.projectId, "7");
    const html = render(router);
    assert.match(html, /aria-label="Projects"/);
    assert.equal(html.includes("<h2>Project 7</h2>"), !missingOutlet);
  } finally { router.dispose(); }
}
const routes = await app("data, pending");
for (const [path, expected] of [
  ["/projects", "Choose a project."], ["/projects/7", "Garden planner"],
  ["/projects/8", "Reading tracker"], ["/projects/99", "404: Project not found"],
  ["/projects/oops", "400: Invalid project ID"], ["/projects/07", "400: Invalid project ID"],
  ["/projects/7/unknown", "Page not found."], ["/unknown", "Page not found."]
]) {
  const router = rr.createMemoryRouter(routes, { initialEntries: [path] });
  try {
    await ready(router);
    const html = render(router);
    assert.ok(html.includes(expected), `${path}: ${html}`);
    if (path.startsWith("/projects")) assert.match(html, /aria-label="Projects"/);
    if (path === "/projects/7") assert.match(html, /href="\/projects"[^>]*>Back to projects/);
  } finally { router.dispose(); }
}
console.log("PASS: Node rendering of nested layouts, missing outlet, relative link, 400/404, and wildcards");

// A controlled promise makes pending and interruption observable without timers.
const detail = routes[0].children.find((r) => r.path === "projects").children.find((r) => r.path === ":projectId");
const originalLoader = detail.loader;
let release!: () => void;
let signal!: AbortSignal;
const gate = new Promise<void>((resolve) => { release = resolve; });
detail.loader = async (args) => {
  if (args.params.projectId === "7") { signal = args.request.signal; await gate; }
  return originalLoader(args);
};
const router = rr.createMemoryRouter(routes, { initialEntries: ["/projects"] });
try {
  const slow = router.navigate("/projects/7");
  assert.equal(router.state.navigation.state, "loading");
  assert.equal(router.state.location.pathname, "/projects");
  assert.match(render(router), /Loading project…/);
  assert.match(render(router), /Choose a project\./);
  await router.navigate("/projects/8");
  assert.equal(signal.aborted, true);
  release();
  await slow;
  assert.equal(router.state.location.pathname, "/projects/8");
  assert.match(render(router), /Reading tracker/);
  await router.navigate(-1);
  assert.equal(router.state.location.pathname, "/projects");
} finally { release(); router.dispose(); }
const initial = rr.createMemoryRouter(routes, { initialEntries: ["/projects/7"] });
try {
  assert.equal(initial.state.initialized, false);
  assert.match(render(initial), /Loading project…/);
  await ready(initial);
} finally { initial.dispose(); detail.loader = originalLoader; }
console.log("PASS: pending screen, initial fallback, cancellation, stale result, and memory-history Back");

// Exercise the real API-loader function with controlled HTTP results.
const api = code("ts", "api-loader.ts").split("const request = new Request")[0];
run("api-contract.ts", `${api}\n${String.raw`
import assert from "node:assert/strict";
const request = new Request("https://academy.example/projects/7");
const input = { params: { projectId: "7" }, request };
for (const [response, expected] of [
  [new Response("missing", { status: 404 }), 404],
  [new Response("private server details", { status: 500 }), "Project service failed"],
  [Response.json({ id: "8", name: "Wrong project" }), "Invalid project response"],
  [Response.json({ id: 7, name: "Wrong type" }), "Invalid project response"],
  [Response.json({ id: "7", name: null }), "Invalid project response"],
  [Response.json(null), "Invalid project response"]
] as const) {
  await assert.rejects(apiProjectLoader(input, async () => response), (error: unknown) =>
    typeof expected === "number" ? error instanceof Response && error.status === expected
      : error instanceof Error && error.message === expected);
}
await assert.rejects(apiProjectLoader(input, async () => new Response("not JSON")), SyntaxError);
await assert.rejects(apiProjectLoader(input, async () => { throw new TypeError("Network failed"); }), TypeError);
for (const id of [undefined, "", "0", "07", "7x", "7/8", " 7", "7\n"]) {
  await assert.rejects(apiProjectLoader({ params: { projectId: id }, request }, async () => {
    throw new Error("Invalid input must not fetch");
  }), (error: unknown) => error instanceof Response && error.status === 400);
}
`}`);
console.log("PASS: API validation, missing record, upstream error, malformed JSON, and network failure");
