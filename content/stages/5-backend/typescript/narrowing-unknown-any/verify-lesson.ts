// Run from any directory with this repository's dependencies installed.
// All compilation and execution happen in memory; this checker writes no files.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
import YAML from 'yaml';
import matter from 'gray-matter';
import { transform } from 'sucrase';

type Exercise = {
  id: string;
  kind: string;
  prompt: string;
  answer?: string;
  tests?: string;
  starter?: string;
  solution?: string;
};
type Question = {
  id: string;
  type: string;
  code?: string;
  options?: { text: string; correct?: boolean }[];
};

const lessonDir = dirname(fileURLToPath(import.meta.url));
const read = (name: string): string => readFileSync(join(lessonDir, name), 'utf8');
// These are authored lesson fixtures; the content linter validates their full schemas.
const exercises: Exercise[] = YAML.parse(read('exercises.yaml')).exercises;
const options: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  types: [],
};
const baseHost = ts.createCompilerHost(options);
const libraries = new Map<string, ts.SourceFile | undefined>();

function diagnostics(code: string): readonly ts.Diagnostic[] {
  const filename = join(lessonDir, '__in_memory_check.ts');
  const host: ts.CompilerHost = {
    ...baseHost,
    getSourceFile(path, languageVersion, onError, shouldCreateNewSourceFile) {
      if (resolve(path) === filename) return ts.createSourceFile(path, code, languageVersion, true);
      if (!libraries.has(path)) {
        libraries.set(path, baseHost.getSourceFile(path, languageVersion, onError, shouldCreateNewSourceFile));
      }
      return libraries.get(path);
    },
    fileExists: (path) => resolve(path) === filename || baseHost.fileExists(path),
    readFile: (path) => resolve(path) === filename ? code : baseHost.readFile(path),
    writeFile: () => { throw new Error('The checker must not write files'); },
  };
  return ts.getPreEmitDiagnostics(ts.createProgram([filename], options, host));
}

function checkTypes(code: string, title: string): void {
  const errors = diagnostics(code);
  if (errors.length) {
    throw new Error(`${title}:\n${ts.formatDiagnostics(errors, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => lessonDir,
      getNewLine: () => '\n',
    })}`);
  }
}

function execute(code: string, language: 'ts' | 'js' = 'ts'): string {
  const output: string[] = [];
  const js = language === 'js' ? code : transform(code, { transforms: ['typescript'], production: true }).code;
  const context = vm.createContext({ console: { log: (...values: unknown[]) => output.push(values.map(String).join(' ')) } });
  // Each example or attempt receives a fresh context.
  vm.runInContext(`"use strict";\n${js}`, context, { timeout: 2000 });
  return output.join('\n').trimEnd();
}

function fences(text: string): { lang: string; meta: string; code: string }[] {
  return [...text.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
    .map((match) => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

function enforceExerciseRules(code: string): void {
  const source = ts.createSourceFile('attempt.ts', code, ts.ScriptTarget.ES2022, true);
  function visit(node: ts.Node): void {
    if (node.kind === ts.SyntaxKind.AnyKeyword || ts.isAsExpression(node)
        || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node)) {
      throw new Error('These exercises require guards without any or type assertions.');
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

function checkAttempt(exercise: Exercise, code: string): { name: string; error?: string }[] {
  assert.ok(exercise.tests, 'Exercise has no tests');
  enforceExerciseRules(code);
  const combined = `${code}\n${exercise.tests}`;
  checkTypes(combined, exercise.id);
  const source = ts.createSourceFile('tests.ts', exercise.tests, ts.ScriptTarget.ES2022, true);
  const names = source.statements.filter(ts.isFunctionDeclaration)
    .map((node) => node.name?.text).filter((name): name is string => !!name?.startsWith('test_'));
  assert.ok(names.length, `${exercise.id}: no test functions found`);
  // Run every test separately so an early failure cannot hide the remaining results.
  return names.map((name) => {
    try {
      execute(`${combined}\n${name}();`);
      return { name };
    } catch (error) {
      // Errors created inside a VM have a different Error constructor.
      return { name, error: String(error) };
    }
  });
}

const args = process.argv.slice(2);
if (args.length) {
  assert.equal(args[0], '--exercise', 'Usage: --exercise ID PATH');
  assert.equal(args.length, 3, 'Usage: --exercise ID PATH');
  const exercise = exercises.find((item) => item.id === args[1] && item.tests);
  assert.ok(exercise, `Unknown coding exercise: ${args[1]}`);
  const results = checkAttempt(exercise, readFileSync(resolve(args[2]), 'utf8'));
  const failures = results.filter((result) => result.error);
  if (failures.length) {
    for (const result of failures) console.error(`FAIL ${exercise.id}/${result.name}: ${result.error}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS ${exercise.id}: strict type check and ${results.length} tests`);
  }
} else {
  const body = matter(read('index.mdx')).content;
  const blocks = fences(body);
  let examples = 0;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (!['ts', 'js'].includes(block.lang)) continue;
    if (block.lang === 'ts') checkTypes(block.code, block.meta);
    assert.equal(blocks[i + 1]?.lang, 'output', `Missing output for ${block.meta}`);
    assert.equal(execute(block.code, block.lang === 'js' ? 'js' : 'ts'), blocks[i + 1].code.trimEnd(), block.meta);
    examples++;
  }
  const demo = blocks.find((block) => block.meta.includes('title="guard-demo.ts"'));
  assert.ok(demo);
  assert.equal(read('guard-demo.ts').trim(), demo.code.trim(), 'Saved demo differs from the lesson');
  console.log(`PASS ${examples} lesson examples: types and exact output (Node ${process.version}, TypeScript ${ts.version})`);

  const unsafe = blocks.find((block) => block.meta.includes('title="unchecked.ts"'));
  assert.ok(unsafe);
  const safer = unsafe.code.replace('const value: any', 'const value: unknown');
  assert.deepEqual(diagnostics(safer).map((error) => error.code), [18046], 'Unknown must reject the unchecked field access');
  console.log('PASS compiler probe: replacing any with unknown rejects the unsafe access');

  // Verify compile-time claims even when they have no printed runtime output.
  const probes: { title: string; code: string; errors: number[] }[] = [
    { title: 'unknown permits transport and equality', errors: [], code: `
      function receive(value: unknown): void {}
      function inspect(value: unknown): void {
        console.log(value); receive(value); value === null; value !== undefined;
      }` },
    { title: 'unknown rejects ordering', errors: [18046], code: `
      function inspect(value: unknown): void { value > 0; }` },
    { title: 'unknown rejects calling', errors: [18046], code: `
      function inspect(value: unknown): void { value(); }` },
    { title: 'unknown is not assignable to string', errors: [2322], code: `
      function inspect(value: unknown): void { const text: string = value; }` },
    { title: 'any permits unchecked operations and assignments', errors: [], code: `
      function inspect(value: any): void {
        value.name; value(); const text: string = value;
      }` },
    { title: 'in proves presence but not a string field', errors: [2322], code: `
      function inspect(value: unknown): void {
        if (typeof value === "object" && value !== null && "name" in value) {
          const name: string = value.name;
        }
      }` },
    { title: 'Array.isArray exposes unchecked elements', errors: [], code: `
      function inspect(value: unknown): void {
        if (Array.isArray(value)) {
          const text: string = value[0]; const count: number = value[0];
        }
      }` },
    { title: 'unknown array elements need checking', errors: [2322], code: `
      function inspect(value: unknown[]): void { const text: string = value[0]; }` },
    { title: 'Number.isInteger is not a type predicate', errors: [2322], code: `
      function inspect(value: unknown): void {
        if (Number.isInteger(value)) { const count: number = value; }
      }` },
    { title: 'a rejected string check leaves unknown', errors: [2322], code: `
      function inspect(value: unknown): void {
        if (typeof value === "string") return;
        const count: number = value;
      }` },
    { title: 'a join combines both possible types', errors: [2322], code: `
      function inspect(value: string | number): void {
        if (typeof value === "string") console.log(value.length);
        else console.log(value.toFixed(1));
        const count: number = value;
      }` },
    { title: 'strict catch variables default to unknown', errors: [18046], code: `
      try { throw 1; } catch (error) { console.log(error.message); }` },
    { title: 'strict reports implicit any parameters', errors: [7006], code: `
      function inspect(value) { return value; }` },
    { title: 'an explicit lying predicate compiles', errors: [], code: `
      function isText(value: unknown): value is string { return true; }` },
    { title: 'predicate type must fit parameter type', errors: [2677], code: `
      function isText(value: number): value is string { return true; }` },
  ];
  for (const probe of probes) {
    assert.deepEqual(diagnostics(probe.code).map((error) => error.code), probe.errors, probe.title);
  }
  console.log(`PASS ${probes.length} additional compiler probes`);

  const named = blocks.find((block) => block.meta.includes('title="named.ts"'));
  const strings = blocks.find((block) => block.meta.includes('title="string-array.ts"'));
  assert.ok(named && strings);
  execute(`${named.code}
    for (const item of [{ name: "" }, { name: "Mira", extra: true },
        Object.create({ name: "Mira" }), function Mira() {}]) {
      if (!isNamed(item)) throw new Error("Named value rejected");
    }
    for (const item of [null, undefined, {}, 17, "Mira", { name: 17 }]) {
      if (isNamed(item)) throw new Error("Invalid Named value accepted");
    }
    function useName(value: Named | number): string {
      return isNamed(value) ? value.name : value.toFixed(0);
    }
    if (useName(function Mira() {}) !== "Mira") throw new Error("Function was excluded");
  `);
  execute(`${strings.code}
    for (const item of [[], [""], ["new", "paid"]]) {
      if (!isStringArray(item)) throw new Error("String array rejected");
    }
    for (const item of [null, {}, "text", ["new", 7], [undefined], new Array(2)]) {
      if (isStringArray(item)) throw new Error("Invalid string array accepted");
    }
    if (!new Array(2).every(item => typeof item === "string")) {
      throw new Error("every should skip missing slots");
    }
  `);
  execute(`${demo.code}
    for (const document of ['{"name":" Mira ","extra":true}', '{"name":"Mira"}']) {
      const customer = parseCustomer(document);
      if (customer.name !== "Mira" || Object.keys(customer).length !== 1) {
        throw new Error("Customer was not normalized into a fresh shape");
      }
    }
    for (const document of ['null', '{}', '[]', '{"name":17}', '{"name":""}',
        '{"name":"   "}', '{', '17', '"Mira"']) {
      let rejected = false;
      try { parseCustomer(document); }
      catch (error) { rejected = error instanceof Error; }
      if (!rejected) throw new Error("Invalid customer accepted: " + document);
    }
  `);
  assert.equal(execute(`
    const unchecked: any = 17;
    const typed: string = unchecked;
    const uncertain: unknown = 17;
    const claimed = uncertain as string;
    console.log(typeof typed, typeof claimed, typeof String(uncertain));
    console.log(typeof null, typeof [], typeof NaN);
    console.log("name" in Object.create({ name: "Mira" }));
  `), 'number number string\nobject object number\ntrue');
  console.log('PASS runtime edge cases: names, arrays, customers, assertions, and inherited fields');

  let tested = 0;
  for (const exercise of exercises.filter((item) => item.tests)) {
    assert.ok(exercise.solution && exercise.starter && exercise.tests);
    const solution = checkAttempt(exercise, exercise.solution);
    assert.ok(solution.every((result) => !result.error), JSON.stringify(solution));
    // Starters must also pass strict checking; only a failing runtime test counts.
    const starter = checkAttempt(exercise, exercise.starter);
    const failures = starter.filter((result) => result.error);
    assert.ok(failures.length, `${exercise.id}: starter unexpectedly passed`);
    console.log(`PASS ${exercise.id}: solution ${solution.length}/${solution.length}; starter fails ${failures.length}/${starter.length}`);
    tested++;
  }
  assert.equal(tested, 2);

  for (const exercise of exercises.filter((item) => item.kind === 'code-reading')) {
    const block = fences(exercise.prompt).find((item) => item.lang === 'ts');
    assert.ok(block);
    checkTypes(block.code, exercise.id);
    const expected = fences(exercise.answer ?? '').find((item) => ['text', 'output'].includes(item.lang));
    assert.ok(expected, `${exercise.id}: answer needs a literal output block`);
    assert.equal(execute(block.code), expected.code, exercise.id);
  }
  const quiz: Question[] = YAML.parse(read('quiz.yaml')).questions;
  const outputQuestions = quiz.filter((item) => item.type === 'output');
  for (const question of outputQuestions) {
    assert.ok(question.code && question.options);
    checkTypes(question.code, question.id);
    const correct = question.options.find((option) => option.correct);
    assert.ok(correct);
    assert.equal(execute(question.code), correct.text, question.id);
  }
  console.log(`PASS 2 code-reading exercises and ${outputQuestions.length} quiz outputs`);
}
