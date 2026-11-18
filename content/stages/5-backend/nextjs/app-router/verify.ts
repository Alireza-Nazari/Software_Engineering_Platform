// Run from the academy repository, whose dependencies include yaml and sucrase.
// No files are generated. An optional exercise id and attempt file grade one attempt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";
import YAML from "yaml";
import matter from "gray-matter";
import { transform } from "sucrase";

type Exercise = { id: string; tests?: string; solution?: string; starter?: string };
type TestResult = { name: string; passed: boolean; message?: string };
const directory = dirname(fileURLToPath(import.meta.url));
const require = createRequire(resolve(directory, "example/package.json"));
const exercises: Exercise[] = YAML.parse(readFileSync(resolve(directory, "exercises.yaml"), "utf8")).exercises;

async function execute(code: string): Promise<string> {
  const output: string[] = [];
  const context = vm.createContext({
    console: { log: (...values: unknown[]) => output.push(values.map(String).join(" ")) },
    setTimeout,
    clearTimeout,
    exports: {},
    module: { exports: {} },
    require,
    URL,
  });
  const js = transform(code, { transforms: ["typescript", "jsx", "imports"], jsxRuntime: "automatic" }).code;
  await vm.runInContext(`(async () => {\n${js}\n})()`, context, { timeout: 5000 });
  return output.join("\n");
}

async function grade(code: string, tests: string): Promise<TestResult[]> {
  const names = [...tests.matchAll(/(?:async\s+)?function\s+(test_\w+)\s*\(/g)].map((match) => match[1]);
  assert.ok(names.length > 0, "Exercise must have test functions");
  const calls = names.map((name) => `
    try {
      await ${name}();
      results.push({ name: ${JSON.stringify(name)}, passed: true });
    } catch (error) {
      results.push({ name: ${JSON.stringify(name)}, passed: false, message: String(error) });
    }
  `).join("\n");
  const output = await execute(`${code}\n${tests}\nconst results: unknown[] = [];\n${calls}\nconsole.log(JSON.stringify(results));`);
  return JSON.parse(output.split("\n").at(-1) ?? "[]");
}

const [exerciseId, attemptPath] = process.argv.slice(2);
if (exerciseId) {
  const exercise = exercises.find((item) => item.id === exerciseId);
  assert.ok(exercise?.tests && attemptPath, "Provide an executable exercise id and an attempt file path");
  const results = await grade(readFileSync(resolve(attemptPath), "utf8"), exercise.tests);
  for (const result of results) {
    console.log(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.message ? `: ${result.message}` : ""}`);
  }
  process.exitCode = results.every((result) => result.passed) ? 0 : 1;
} else {
  for (const exercise of exercises.filter((item) => item.tests)) {
    assert.ok(exercise.solution && exercise.starter && exercise.tests);
    const solution = await grade(exercise.solution, exercise.tests);
    const starter = await grade(exercise.starter, exercise.tests);
    assert.ok(solution.every((result) => result.passed), `${exercise.id}: solution failed`);
    assert.ok(starter.some((result) => !result.passed), `${exercise.id}: starter unexpectedly passed`);
    const starterPasses = starter.filter((result) => result.passed).length;
    console.log(`${exercise.id}: solution ${solution.length}/${solution.length}; starter ${starterPasses}/${starter.length} (rejected)`);
  }

  const { content } = matter(readFileSync(resolve(directory, "index.mdx"), "utf8"));
  const fences = [...content.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)];
  let runnableCount = 0;
  let sourceCount = 0;
  for (let index = 0; index < fences.length; index++) {
    const [, language, meta, code] = fences[index];
    if (language === "ts" && /\brun\b/.test(meta)) {
      const expected = fences[index + 1];
      assert.equal(expected?.[1], "output");
      assert.equal((await execute(code)).trimEnd(), expected[3].trimEnd());
      runnableCount++;
    }
    const title = /title="([^"]+)"/.exec(meta)?.[1];
    if (title && /^(?:example\/)?app\//.test(title)) {
      const relative = title.replace(/^example\//, "");
      assert.equal(code.trimEnd(), readFileSync(resolve(directory, "example", relative), "utf8").trimEnd(), title);
      sourceCount++;
    }
  }
  console.log(`lesson: ${runnableCount} runnable output checked; ${sourceCount} source files match`);

  const quiz = YAML.parse(readFileSync(resolve(directory, "quiz.yaml"), "utf8"));
  let quizCount = 0;
  for (const question of quiz.questions.filter((item: { type: string }) => item.type === "output")) {
    const correct = question.options.find((option: { correct?: boolean }) => option.correct);
    assert.equal((await execute(question.code)).trimEnd(), correct.text);
    quizCount++;
  }
  console.log(`quiz: ${quizCount} output checked`);
}
