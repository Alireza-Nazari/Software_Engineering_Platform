/**
 * Run from the repository with its normal dependencies installed, using Node 26.
 * No arguments: check every solution and confirm that every starter fails.
 * With arguments: verify-exercises.ts EXERCISE_ID /path/to/attempt.ts
 * All generated files stay inside this lesson's ignored .verify directory.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";

type Exercise = { id: string; tests?: string; starter?: string; solution?: string };
const directory = dirname(fileURLToPath(import.meta.url));
const work = join(directory, ".verify", "exercise-checks");
mkdirSync(work, { recursive: true });
const exercises = (YAML.parse(readFileSync(join(directory, "exercises.yaml"), "utf8")) as {
  exercises: Exercise[];
}).exercises.filter((exercise) => exercise.tests);

function run(exercise: Exercise, code: string, shouldPass = true): void {
  const file = join(work, `${exercise.id}.ts`);
  writeFileSync(file, `${code}\n${exercise.tests}\nexport {};\n`);
  const result = spawnSync(process.execPath, [file], { encoding: "utf8", timeout: 10000 });
  if (result.error) throw result.error;
  assert.equal(result.signal, null, "The test process was interrupted");
  if (shouldPass) {
    assert.equal(result.status, 0, result.stderr);
  } else {
    assert.notEqual(result.status, 0, `Starter unexpectedly passed: ${exercise.id}`);
    assert.doesNotMatch(result.stderr, /SyntaxError|ERR_MODULE_NOT_FOUND|ReferenceError/,
      "A broken test environment is not a valid starter failure");
    assert.match(result.stderr, /Error: (Wrong capture or record|Not implemented)/,
      "The starter must fail for its intended behavior");
  }
}

const [id, attempt] = process.argv.slice(2);
if (id) {
  const exercise = exercises.find((item) => item.id === id);
  if (!exercise || !attempt) throw new Error("Supply a coding exercise ID and an attempt.ts path");
  run(exercise, readFileSync(resolve(attempt), "utf8"));
  console.log(`PASS attempt: ${id}`);
} else {
  for (const exercise of exercises) {
    run(exercise, exercise.solution!);
    console.log(`PASS solution: ${exercise.id}`);
    run(exercise, exercise.starter!, false);
    console.log(`FAIL as required starter: ${exercise.id}`);
  }
}
