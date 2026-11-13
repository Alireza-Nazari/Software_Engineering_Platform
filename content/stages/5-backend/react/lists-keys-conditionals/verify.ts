// Lesson-local verification. Uses installed dependencies and writes no files.
// Run from the repository root. Checked with Node 26.8.1 (native TypeScript stripping).
//   node content/stages/5-backend/react/lists-keys-conditionals/verify.ts
//   node content/stages/5-backend/react/lists-keys-conditionals/verify.ts EXERCISE ATTEMPT.ts
//   node content/stages/5-backend/react/lists-keys-conditionals/verify.ts --example work-board.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { format } from "node:util";
import { transform } from "sucrase";
import YAML from "yaml";
import matter from "gray-matter";
import ts from "typescript";
import { compile } from "@mdx-js/mdx";

type Exercise = {
  id: string;
  prompt: string;
  answer?: string;
  starter?: string;
  solution?: string;
  tests?: string;
};
type Fence = { lang: string; meta: string; code: string };
type Question = { id: string; type: string; code?: string; options?: { text: string; correct?: boolean }[] };

const require = createRequire(import.meta.url);
const local = (name: string) => new URL(name, import.meta.url);
const source = readFileSync(local("index.mdx"), "utf8");
const exercises: Exercise[] = YAML.parse(readFileSync(local("exercises.yaml"), "utf8")).exercises;
const questions: Question[] = YAML.parse(readFileSync(local("quiz.yaml"), "utf8")).questions;

function fences(text: string): Fence[] {
  return Array.from(text.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm),
    match => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

function execute(code: string, tests?: string, onlyTest?: string): { output: string; tests: number } {
  const names = tests ? Array.from(tests.matchAll(/function (test_\w+)\(/g), match => match[1])
    .filter(name => !onlyTest || name === onlyTest) : [];
  if (tests) assert.ok(names.length > 0, "The exercise must define tests");
  const suffix = names.map(name => `
    try { ${name}(); }
    catch (error) { error.message = ${JSON.stringify(name + ": ")} + error.message; throw error; }
  `).join("\n");
  const js = transform(`${code}\n${tests ?? ""}\n${suffix}`, {
    transforms: ["typescript", "jsx", "imports"],
    jsxRuntime: "automatic",
    filePath: "lesson.tsx",
  }).code;
  const lines: string[] = [];
  const module = { exports: {} };
  const capture = {
    log: (...args: unknown[]) => lines.push(format(...args)),
    warn: (...args: unknown[]) => lines.push(format(...args)),
    error: (...args: unknown[]) => lines.push(format(...args)),
  };
  new Function("require", "module", "exports", "console", js)(require, module, module.exports, capture);
  return { output: lines.join("\n").trimEnd(), tests: names.length };
}

// Virtual source files let the real TypeScript compiler check examples without
// creating output or scratch files anywhere in the repository.
function checkTypes(units: string[], expectedCodes: number[] = []): void {
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: ["node"],
  };
  const virtual = new Map(units.map((code, index) => [
    fileURLToPath(local(`.verify-${index}.tsx`)), `${code}\nexport {};`,
  ]));
  const host = ts.createCompilerHost(options);
  const originalGet = host.getSourceFile.bind(host);
  host.getSourceFile = (name, target, onError, fresh) => {
    const code = virtual.get(name);
    return code === undefined ? originalGet(name, target, onError, fresh)
      : ts.createSourceFile(name, code, target, true, ts.ScriptKind.TSX);
  };
  const program = ts.createProgram([...virtual.keys()], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(errors.map(error => error.code), expectedCodes, ts.formatDiagnosticsWithColorAndContext(errors, {
    getCanonicalFileName: name => name,
    getCurrentDirectory: () => fileURLToPath(local(".")),
    getNewLine: () => "\n",
  }));
}

const blocks = fences(matter(source).content);
const args = process.argv.slice(2);
if (args[0] === "--example") {
  const block = blocks.find(block => block.meta.includes(`title="${args[1]}"`));
  assert.ok(block, "Unknown example title");
  console.log(execute(block.code).output);
} else if (args.length) {
  assert.equal(args.length, 2, "Usage: verify.ts EXERCISE ATTEMPT.ts");
  const exercise = exercises.find(exercise => exercise.id === args[0]);
  assert.ok(exercise?.tests, "Unknown coding/debugging exercise");
  const attempt = readFileSync(args[1], "utf8");
  checkTypes([`${attempt}\n${exercise.tests}`]);
  const result = execute(attempt, exercise.tests);
  console.log(`${exercise.id}: ${result.tests} tests passed`);
} else {
  let programs = 0;
  let tests = 0;
  let rejected = 0;
  const typedUnits: string[] = [];
  const starterFailures: string[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!["ts", "tsx"].includes(block.lang)) continue;
    assert.equal(blocks[i + 1]?.lang, "output", "Every example needs recorded output");
    assert.equal(execute(block.code).output, blocks[i + 1].code, block.meta);
    typedUnits.push(block.code);
    programs++;
  }
  for (const question of questions.filter(question => question.type === "output")) {
    assert.ok(question.code);
    const expected = question.options?.find(option => option.correct)?.text;
    assert.equal(execute(question.code).output, expected, question.id);
    typedUnits.push(question.code);
    programs++;
  }
  for (const exercise of exercises) {
    for (const block of fences(exercise.prompt).filter(block => block.lang === "ts")) {
      const expected = fences(exercise.answer ?? "").find(block => block.lang === "text");
      assert.ok(expected, "Code-reading exercise needs recorded output");
      assert.equal(execute(block.code).output, expected.code, exercise.id);
      // Confirm the stated type error, rather than silently skipping the compiler.
      checkTypes([block.code], [2769]);
      programs++;
    }
    if (!exercise.tests) continue;
    assert.ok(exercise.solution && exercise.starter);
    const solutionResult = execute(exercise.solution, exercise.tests);
    tests += solutionResult.tests;
    const commandOutput = fences(exercise.prompt).find(block => block.lang === "output");
    assert.equal(commandOutput?.code, `${exercise.id}: ${solutionResult.tests} tests passed`,
      `${exercise.id}: recorded exercise command output must match`);
    typedUnits.push(`${exercise.solution}\n${exercise.tests}`);
    // Both starters are valid TypeScript. Require a failing assertion, not an
    // import or syntax error that could make a broken harness look successful.
    typedUnits.push(`${exercise.starter}\n${exercise.tests}`);
    const failedTests: string[] = [];
    for (const [, name] of exercise.tests.matchAll(/function (test_\w+)\(/g)) {
      try {
        execute(exercise.starter, exercise.tests, name);
      } catch (error) {
        assert.ok(error instanceof assert.AssertionError, `${exercise.id}/${name}: expected a test assertion`);
        failedTests.push(name);
      }
    }
    assert.ok(failedTests.length > 0, `${exercise.id}: starter must fail`);
    starterFailures.push(`${exercise.id}: starter fails ${failedTests.length} assertions`);
    rejected++;
  }
  checkTypes(typedUnits);
  const plugins = new URL("../../../../../src/lib/markdown/", import.meta.url);
  const { remarkRunnableCells } = await import(new URL("remark-runnable-cells.mjs", plugins).href);
  const { remarkMermaid } = await import(new URL("remark-mermaid.mjs", plugins).href);
  const { remarkLessonTemplate } = await import(new URL("remark-lesson-template.mjs", plugins).href);
  const compiled = await compile({ value: matter(source).content, path: fileURLToPath(local("index.mdx")) }, {
    remarkPlugins: [remarkRunnableCells, remarkMermaid, remarkLessonTemplate],
  });
  assert.ok(String(compiled).includes("Objectives"), "Template section 2 must be inserted automatically");
  const report = [
    `${programs} program outputs match`,
    `${tests} exercise tests pass; ${rejected} starters fail`,
    ...starterFailures,
    "TypeScript strict check and MDX compilation pass",
  ].join("\n");
  const commandIndex = blocks.findIndex(block => block.lang === "bash" &&
    block.code === "node content/stages/5-backend/react/lists-keys-conditionals/verify.ts");
  assert.ok(commandIndex >= 0, "The lesson must show the verifier command");
  assert.equal(blocks[commandIndex + 1]?.code, report, "Recorded verifier output must match");
  console.log(report);
}
