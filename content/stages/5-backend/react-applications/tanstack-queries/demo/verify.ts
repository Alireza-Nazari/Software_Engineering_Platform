import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import { QueryClient, hashKey } from "@tanstack/react-query";
import { parse } from "yaml";
import { getIssues, issueKey } from "./api.ts";
import { demoTransport } from "./fixture.ts";

const directory = fileURLToPath(new URL(".", import.meta.url));
const mdx = readFileSync(new URL("../index.mdx", import.meta.url), "utf8");
const labs = readdirSync(directory).filter((name) => name.endsWith("-lab.ts")).sort();
for (const name of [...labs, "api.ts", "fixture.ts", "app.tsx", "effect-version.tsx"]) {
  const source = readFileSync(new URL(name, import.meta.url), "utf8");
  assert.ok(mdx.includes(source), `${name} differs from the lesson`);
  if (!name.endsWith("-lab.ts")) continue;
  const position = mdx.indexOf(`title="${name}"`);
  const expected = mdx.slice(position).match(/^title="[^"\n]+"\n[\s\S]*?\n```\s*\n```output(?: title="[^"\n]+")?\n([\s\S]*?)\n```/)?.[1];
  assert.ok(expected, `${name} has no recorded output`);
  const output = execFileSync(process.execPath, [name], { cwd: directory, encoding: "utf8" });
  assert.equal(output.trimEnd(), expected);
}
console.log(`Lesson snippets match files; all ${labs.length} recorded lab outputs match execution.`);

const signal = new AbortController().signal;
assert.deepEqual(await getIssues(7, "open", signal, async (url, init) => {
  assert.equal(url, "/api/projects/7/issues?status=open");
  assert.equal(init.signal, signal);
  return Response.json([{ id: 1, title: "Fix login", status: "open" }]);
}), [{ id: 1, title: "Fix login", status: "open" }]);
assert.deepEqual(await getIssues(8, "closed", signal, async () => Response.json([])), []);
await assert.rejects(getIssues(7, "open", signal, async () => Response.json({}, { status: 503 })), /HTTP 503/);
await assert.rejects(getIssues(7, "open", signal, async () => Response.json([{ id: "wrong" }])), /Invalid issue response/);
await assert.rejects(getIssues(7, "open", signal, async () => new Response("not json")), SyntaxError);
const controller = new AbortController();
const canceled = getIssues(7, "open", controller.signal, demoTransport);
controller.abort();
await assert.rejects(canceled, { name: "AbortError" });
console.log("Request checks passed: URL, signal, success, empty data, HTTP failure, invalid JSON shape, parse failure, and cancellation.");

const client = new QueryClient();
let calls = 0;
let finish!: (value: string) => void;
const options = {
  queryKey: issueKey(7, "open"),
  queryFn: () => { calls += 1; return new Promise<string>((resolve) => { finish = resolve; }); },
  staleTime: Infinity,
};
const first = client.query(options);
const second = client.query(options);
assert.equal(calls, 1);
finish("shared");
assert.deepEqual(await Promise.all([first, second]), ["shared", "shared"]);
assert.equal(await client.query(options), "shared");
assert.equal(calls, 1);
assert.equal(hashKey(["issues", { status: "open", page: 2 }]), hashKey(["issues", { page: 2, status: "open" }]));
assert.notEqual(hashKey(["issues", 7, "open"]), hashKey(["issues", "open", 7]));
client.clear();
console.log("Cache checks passed: overlapping reads share a request, fresh reads reuse it, and key ordering matches the lesson.");

const quiz = parse(readFileSync(new URL("../quiz.yaml", import.meta.url), "utf8")) as {
  questions: { type: string; code?: string; options: { text: string; correct?: boolean }[] }[];
};
for (const question of quiz.questions.filter((item) => item.type === "output")) {
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", stripTypeScriptTypes(question.code!)], { encoding: "utf8" });
  assert.equal(output.trimEnd(), question.options.find((option) => option.correct)?.text);
}
console.log("Quiz output matches execution.");

await import("./policy-check.ts");
await import("./effect-check.ts");
