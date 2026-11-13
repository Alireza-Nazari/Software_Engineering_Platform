// Run from the repository root with the dependencies already installed.
// Uses in-memory compilation and execution; writes no generated files.
import { readFileSync } from "node:fs";
import vm from "node:vm";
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
assert.equal(cells, 2);
assert.equal(questions, 2);
assert.equal(exercises, 2);
const reactSummary = await verifyReact(lesson, check);
const summary = [
  `${cells} runnable cells and ${questions} quiz outputs match.`,
  `${exercises} exercise solutions pass (${tests} tests); ${exercises} starters fail on assertions.`,
  reactSummary,
].join("\n");
const outputs = [...lesson.matchAll(/```output\n([\s\S]*?)\n```/g)];
assert.equal(outputs.length, 7, "Every output block needs a verification scenario");
check(summary, outputs.at(-1)![1], "Verifier command");
console.log(summary);
