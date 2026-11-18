// Probe routing mistakes in a disposable project; the supplied example stays intact.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const lesson = dirname(fileURLToPath(import.meta.url));
mkdirSync(resolve(lesson, ".checks"), { recursive: true });
const fixture = mkdtempSync(resolve(lesson, ".checks/conventions-"));
const example = resolve(lesson, "example");
cpSync(resolve(example, "app"), resolve(fixture, "app"), { recursive: true });
for (const name of ["package.json", "tsconfig.json", "next.config.ts"]) {
  cpSync(resolve(example, name), resolve(fixture, name));
}
symlinkSync(resolve(example, "node_modules"), resolve(fixture, "node_modules"), "dir");
const index = resolve(fixture, "app/(catalog)/books/page.tsx");
renameSync(index, resolve(dirname(index), "Books.tsx"));
const layout = resolve(dirname(index), "layout.tsx");
const correctLayout = readFileSync(layout, "utf8");
writeFileSync(layout, correctLayout.replace("{children}", ""));
for (const folder of ["catalog/books", "_probe"]) {
  mkdirSync(resolve(fixture, "app", folder), { recursive: true });
  cpSync(resolve(example, "app/page.tsx"), resolve(fixture, "app", folder, "page.tsx"));
}
mkdirSync(resolve(fixture, "app/guide/[...parts]"), { recursive: true });
cpSync(resolve(example, "app/help/[[...parts]]/page.tsx"), resolve(fixture, "app/guide/[...parts]/page.tsx"));

const base = "http://127.0.0.1:3103";
const server = spawn(process.execPath, [resolve(example, "node_modules/next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "3103"], {
  cwd: fixture,
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", WATCHPACK_POLLING: "1000" },
  stdio: ["ignore", "pipe", "pipe"],
});
let logs = "";
server.stdout.on("data", (data) => { logs += String(data); });
server.stderr.on("data", (data) => { logs += String(data); });

async function request(path: string): Promise<{ status: number; html: string }> {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(180000) });
  return { status: response.status, html: await response.text() };
}

try {
  const deadline = Date.now() + 120000;
  while (!logs.includes("Ready in")) {
    assert.equal(server.exitCode, null, logs);
    assert.ok(Date.now() < deadline, `Server startup timed out: ${logs}`);
    await delay(200);
  }
  assert.equal((await request("/books")).status, 404);
  console.log("Books.tsx instead of page.tsx: /books returns 404");
  const detail = await request("/books/moon");
  assert.equal(detail.status, 200);
  assert.ok(detail.html.includes("Catalog shelf"));
  assert.ok(!detail.html.includes("<h1>Moon Atlas</h1>"));
  console.log("Missing children: detail route matches but its heading is absent");
  assert.equal((await request("/catalog/books")).status, 200);
  console.log("Literal catalog folder: /catalog/books exists; group name still omitted from /books/moon");
  assert.equal((await request("/_probe")).status, 404);
  console.log("Private folder: even _probe/page.tsx creates no destination");
  assert.equal((await request("/guide")).status, 404);
  assert.ok((await request("/guide/account/password")).html.includes("<h1>account / password</h1>"));
  console.log("Required catch-all: /guide returns 404; /guide/account/password captures two parts");
  // Let Next.js observe the restored files, then retry until its route tree has refreshed.
  renameSync(resolve(dirname(index), "Books.tsx"), index);
  writeFileSync(layout, correctLayout);
  let repaired = false;
  const repairDeadline = Date.now() + 60000;
  while (!repaired && Date.now() < repairDeadline) {
    const indexPage = await request("/books");
    const detailPage = await request("/books/moon");
    repaired = indexPage.status === 200 && indexPage.html.includes("<h1>Books</h1>") && detailPage.html.includes("<h1>Moon Atlas</h1>");
    if (!repaired) await delay(250);
  }
  assert.ok(repaired, "Restoring page.tsx and children must recover index and detail headings");
  console.log("Restored page.tsx and children: index and detail headings return");
} finally {
  writeFileSync(resolve(fixture, "server.log"), logs);
  if (server.exitCode === null) {
    server.kill("SIGTERM");
    await once(server, "exit");
  }
}
