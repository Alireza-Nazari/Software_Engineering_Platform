// Run from the repository root with the dependencies already installed.
// Uses in-memory compilation and execution; writes no generated files.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { parse } from "yaml";
import { transform } from "sucrase";
import assert from "node:assert/strict";
import { verifyReact } from "./verify-react.ts";

const read = (name: string): string => readFileSync(new URL(name, import.meta.url), "utf8");
const execute = (source: string): string => {
  const output: string[] = [];
  const code = transform(source, { transforms: ["typescript"], production: true }).code;
  vm.runInNewContext(code, { console: { log: (...values: unknown[]) => output.push(values.map(String).join(" ")) } }, { timeout: 1000 });
  return output.join("\n");
};

const lesson = read("index.mdx");
const check = (actual: string, expected: string, label: string) => {
  assert.equal(actual, expected, `${label} output differs`);
  if (process.argv.includes("--transcripts")) console.log(`${label}:\n${actual}\n`);
};
let cells = 0;
for (const match of lesson.matchAll(/```ts run[^\n]*\n([\s\S]*?)\n```\s*```output\n([\s\S]*?)\n```/g)) {
  check(execute(match[1]), match[2], `Cell ${cells + 1}`);
  cells++;
}
let questions = 0;
for (const question of parse(read("quiz.yaml")).questions) {
  if (question.type !== "output") continue;
  const expected = question.options.find((option: { correct?: boolean }) => option.correct).text;
  check(execute(question.code), expected, `Quiz ${question.id}`);
  questions++;
}
let exercises = 0;
let tests = 0;
for (const exercise of parse(read("exercises.yaml")).exercises) {
  if (exercise.lang !== "ts" || !exercise.tests) continue;
  const names = [...exercise.tests.matchAll(/^function (test_\w+)\(/gm)].map(match => match[1]);
  assert.ok(names.length, `No tests found for ${exercise.id}`);
  const definitions = exercise.tests.replace(/^test_\w+\(\);\s*$/gm, "");
  // Both implementations must load successfully; syntax errors do not count as a caught bug.
  execute(exercise.starter + "\n" + definitions);
  let starterFailed = false;
  for (const name of names) {
    execute(exercise.solution + "\n" + definitions + `\n${name}();`);
    tests++;
    try { execute(exercise.starter + "\n" + definitions + `\n${name}();`); }
    catch (error) {
      // Errors cross VM realms, so instanceof Error is not suitable here.
      const failure = error as { name?: string; message?: string };
      if (failure.name !== "Error" || !definitions.includes(`new Error("${failure.message}")`)) throw error;
      starterFailed = true;
      if (process.argv.includes("--transcripts")) console.log(`${exercise.id}/${name}: starter rejected (${failure.message})`);
    }
  }
  if (!starterFailed) throw new Error(`Starter ${exercise.id} unexpectedly passed`);
  exercises++;
}
assert.equal(cells, 4);
assert.equal([...lesson.matchAll(/```ts run\b/g)].length, cells, "Each runnable cell needs its own following output");
assert.equal(questions, 2);
assert.equal(exercises, 2);
// Verify the literal source excerpt and execute the installed React functions in isolation.
const require = createRequire(import.meta.url);
assert.equal(require("react/package.json").version, "19.3.1");
assert.equal(require("react-dom/package.json").version, "19.3.1");
const reactSource = readFileSync(join(dirname(require.resolve("react-dom/package.json")), "cjs/react-dom-client.development.js"), "utf8");
const callbackSource = reactSource.match(/    function updateCallback\(callback, deps\) \{[\s\S]*?\n    \}/)?.[0];
const equalitySource = reactSource.match(/    function areHookInputsEqual\(nextDeps, prevDeps\) \{[\s\S]*?\n    \}/)?.[0];
assert.ok(callbackSource && equalitySource, "Installed React source functions must exist");
const excerpt = lesson.match(/```js title="react-dom 19\.3\.1, react-dom-client\.development\.js"\n([\s\S]*?)\n```/)?.[1];
assert.equal(excerpt, `${callbackSource}\n${equalitySource}`, "The displayed internals must match the installed source exactly");
const warnings: unknown[][] = [];
const retained = () => "music";
const supplied = () => "art";
const hook = { memoizedState: [retained, ["a"]] as [() => string, unknown[]] };
const internals = vm.createContext({
  ignorePreviousDependencies: false,
  currentHookNameInDev: "useCallback",
  objectIs: Object.is,
  console: { error: (...args: unknown[]) => warnings.push(args) },
  updateWorkInProgressHook: () => hook,
});
vm.runInContext(`${callbackSource}\n${equalitySource}`, internals, { timeout: 1000 });
for (const [previous, next, equal] of [
  [["a"], ["a", "extra"], true],
  [["a", "extra"], ["a"], true],
  [[], ["extra"], true],
  [["a"], ["b", "extra"], false],
] as [unknown[], unknown[], boolean][]) {
  warnings.length = 0;
  hook.memoizedState = [retained, previous];
  assert.equal(internals.updateCallback(supplied, next), equal ? retained : supplied);
  assert.equal(hook.memoizedState[0], equal ? retained : supplied);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0][0], "The final argument passed to %s changed size between renders. The order and size of this array must remain constant.\n\nPrevious: %s\nIncoming: %s");
  assert.equal(warnings[0][1], "useCallback");
}
const reactSummary = await verifyReact(lesson, check);
const summary = [
  `${cells} runnable cells and ${questions} quiz outputs match.`,
  `${exercises} exercise solutions pass (${tests} tests); ${exercises} starters fail on assertions.`,
  "React DOM source excerpt and 4 dependency-length checks pass.",
  reactSummary,
].join("\n");
// The command summary is paired with its own shell fence, independent of other outputs.
const expectedSummary = lesson.match(/```sh\n[^`]*node content\/stages\/5-backend\/react\/usememo-and-usecallback\/verify\.ts\n```\s*```output\n([\s\S]*?)\n```/)?.[1];
assert.ok(expectedSummary, "The verifier command needs its summary output");
check(summary, expectedSummary, "Verifier command");
// The ESLint transcript is checked separately in the documented temporary project.
const outputCount = [...lesson.matchAll(/```output\n/g)].length;
assert.equal(outputCount, cells + 5 + 1 + 1, "Outputs must cover cells, React transcripts, ESLint, and the verifier command");
console.log(summary);
