import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import vm from "node:vm";
import { parse } from "yaml";

type Exercise = { id: string; starter?: string; solution?: string; tests?: string };
const { exercises } = parse(readFileSync(new URL("../exercises.yaml", import.meta.url), "utf8")) as { exercises: Exercise[] };

async function run(code: string, tests: string): Promise<{ total: number; failures: string[] }> {
  const names = Array.from(tests.matchAll(/(?:async\s+)?function\s+(test_\w+)\s*\(/g), (match) => match[1]);
  if (names.length === 0) throw new Error("No tests discovered");
  const source = `(async () => {
    ${code}
    ${tests}
    const failures = [];
    for (const test of [${names.join(",")}]) {
      try { await test(); } catch (error) { failures.push(test.name + ": " + String(error)); }
    }
    return failures;
  })()`;
  const failures: string[] = await vm.runInNewContext(stripTypeScriptTypes(source), {}, { timeout: 2_000 });
  return { total: names.length, failures };
}

const [id, attempt] = process.argv.slice(2);
if (id) {
  const exercise = exercises.find((item) => item.id === id && item.tests);
  if (!exercise?.tests || !attempt) throw new Error("Usage: node exercise-check.ts EXERCISE-ID attempt.ts");
  const { failures, total } = await run(readFileSync(attempt, "utf8"), exercise.tests);
  if (failures.length) throw new Error(failures.join("\n"));
  console.log(`${id}: ${total}/${total} tests passed`);
} else {
  for (const exercise of exercises.filter((item) => item.tests)) {
    const { failures, total } = await run(exercise.solution!, exercise.tests!);
    if (failures.length) throw new Error(`${exercise.id} solution: ${failures.join("; ")}`);
    const { failures: starterFailures } = await run(exercise.starter!, exercise.tests!);
    if (starterFailures.length === 0) throw new Error(`${exercise.id}: starter unexpectedly passed`);
    console.log(`${exercise.id}: solution ${total}/${total} passed; starter ${starterFailures.length}/${total} failed`);
  }
}
