// Run from the repository root with:
// node content/stages/5-backend/typescript/discriminated-unions-and-never/verify.ts
// Checks snippets in memory. CLI checks use a temporary directory inside this
// lesson, removed in finally; no generated files are left behind.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'node:util';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { parse } from 'yaml';
import { transform } from 'sucrase';

const directory = dirname(fileURLToPath(import.meta.url));
const read = (name: string): string => readFileSync(join(directory, name), 'utf8');
const document = read('index.mdx');
const options: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.CommonJS,
  types: [],
  skipLibCheck: true,
};

function diagnostics(source: string): readonly ts.Diagnostic[] {
  const filename = join(directory, '__in_memory_example.ts');
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (path, languageVersion, onError, shouldCreateNewSourceFile) =>
    path === filename
      ? ts.createSourceFile(filename, source, languageVersion, true)
      : original(path, languageVersion, onError, shouldCreateNewSourceFile);
  const program = ts.createProgram([filename], options, host);
  return ts.getPreEmitDiagnostics(program);
}

function diagnosticText(items: readonly ts.Diagnostic[]): string {
  return items.map(item => `TS${item.code}: ${ts.flattenDiagnosticMessageText(item.messageText, '\n')}`).join('\n');
}

function check(source: string, title: string): void {
  const errors = diagnostics(source);
  assert.equal(errors.length, 0, `${title}\n${diagnosticText(errors)}`);
}

function execute(source: string): string {
  const output: string[] = [];
  const code = transform(source, { transforms: ['typescript', 'imports'], production: true }).code;
  runInNewContext(code, { console: { log: (...values: unknown[]) => output.push(format(...values)) } }, { timeout: 1000 });
  return output.join('\n');
}

function fences(source: string): { lang: string; meta: string; code: string }[] {
  return [...source.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
    .map(match => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

type Exercise = {
  id: string;
  tests?: string;
  solution?: string;
  starter?: string;
  prompt: string;
  answer?: string;
};

function checkNewVariant(source: string, exerciseId: string): void {
  const name = exerciseId === 'repair-silent-fallback' ? 'Result' : 'Job';
  const file = ts.createSourceFile('submission.ts', source, options.target!, true);
  const declaration = file.statements.find((node): node is ts.TypeAliasDeclaration =>
    ts.isTypeAliasDeclaration(node) && node.name.text === name);
  assert.ok(declaration && ts.isUnionTypeNode(declaration.type), `Keep the supplied ${name} union.`);
  // Edit the parsed union's end, so formatting and helper names do not matter.
  const end = declaration.type.end;
  const extended = source.slice(0, end) + ' | { kind: "__new_case__" }' + source.slice(end);
  const errors = diagnostics(extended);
  assert.ok(errors.some(item =>
    [2322, 2345].includes(item.code) && /__new_case__/.test(diagnosticText([item])) &&
    /(?:parameter of )?type 'never'/.test(diagnosticText([item]))),
  `A new ${name} variant must fail at a never check; a silent default is not enough.`);
}

function checkExercise(source: string, exercise: Exercise): string {
  const file = ts.createSourceFile('submission.ts', source, options.target!, true);
  function visit(node: ts.Node): void {
    assert.ok(!ts.isAsExpression(node) && !ts.isTypeAssertionExpression(node) &&
      !ts.isNonNullExpression(node), 'Use narrowing rather than assertions in this exercise.');
    ts.forEachChild(node, visit);
  }
  visit(file);
  assert.doesNotMatch(source, /@ts-(?:ignore|nocheck|expect-error)/,
    'Keep compiler suppression comments out of your implementation.');
  check(source + '\n' + exercise.tests, exercise.id);
  const actual = execute(source + '\n' + exercise.tests);
  checkNewVariant(source, exercise.id);
  return actual + '\nadded-variant check passed';
}

// Optional learner mode: check a submitted implementation against one exercise's tests.
const exercises: Exercise[] = parse(read('exercises.yaml')).exercises;
const [exerciseId, submissionPath] = process.argv.slice(2);
if (exerciseId || submissionPath) {
  assert.ok(exerciseId && submissionPath, 'Usage: node verify.ts EXERCISE_ID PATH_TO_SOLUTION.ts');
  const exercise = exercises.find(item => item.id === exerciseId);
  assert.ok(exercise?.tests, 'Choose repair-silent-fallback or implement-job-summary.');
  console.log(checkExercise(readFileSync(submissionPath, 'utf8'), exercise));
  process.exit(0);
}

let runnableCount = 0;
let expectedErrors = 0;
const blocks = fences(document);
for (let i = 0; i < blocks.length; i++) {
  const block = blocks[i];
  if (block.lang !== 'ts') continue;
  if (block.meta.includes('fails type checking')) {
    const expected = Number(/TS(\d+)/.exec(block.meta)?.[1] ?? 2345);
    const errors = diagnostics(block.code);
    assert.deepEqual(errors.map(item => item.code), [expected], block.meta);
    if (expected === 2339) {
      assert.equal(ts.flattenDiagnosticMessageText(errors[0].messageText, '\n'), blocks[i + 1].code);
    }
    console.log('Expected compiler error:', diagnosticText(errors));
    expectedErrors++;
  } else if (block.meta.includes('intentional compiler error')) {
    const errors = diagnostics(block.code);
    assert.deepEqual(errors.map(item => item.code), [2345]);
    assert.equal(ts.flattenDiagnosticMessageText(errors[0].messageText, '\n'), blocks[i + 1].code);
    console.log('Expected compiler error:', diagnosticText(errors));
    expectedErrors++;
  } else {
    check(block.code, block.meta);
    const actual = execute(block.code);
    if (/\brun\b/.test(block.meta)) {
      assert.equal(blocks[i + 1]?.lang, 'output', 'A runnable cell needs output.');
      assert.equal(actual, blocks[i + 1].code, block.meta);
      console.log(`${block.meta.trim()}:\n${actual}`);
      runnableCount++;
    }
  }
}

const quiz = parse(read('quiz.yaml')).questions;
let quizSamples = 0;
for (const question of quiz) {
  if (!question.code) continue;
  check(question.code, `quiz ${question.id}`);
  const actual = execute(question.code);
  if (question.type === 'output') {
    assert.equal(actual, question.options.find((option: { correct?: boolean }) => option.correct).text, question.id);
  }
  if (question.id === 'optional-is-not-dependent') assert.equal(actual, 'undefined');
  quizSamples++;
}

let solutionCount = 0;
let starterFailures = 0;
let evolutionFailures = 0;
for (const exercise of exercises) {
  if (exercise.tests) {
    assert.ok(exercise.solution && exercise.starter);
    const solution = exercise.solution + '\n' + exercise.tests;
    check(solution, `solution ${exercise.id}`);
    console.log(`${exercise.id}: ${checkExercise(exercise.solution, exercise)}`);
    solutionCount++;
    const starter = exercise.starter + '\n' + exercise.tests;
    check(starter, `starter ${exercise.id}`);
    const expectedFailure = exercise.id === 'repair-silent-fallback'
      ? /busy must retain its retry delay/ : /queued position was lost/;
    assert.throws(() => execute(starter), expectedFailure);
    console.log(`${exercise.id} starter fails: ${expectedFailure.source}`);
    starterFailures++;
    // A fourth case must be reported by the exhaustive solution even without a runtime example.
    checkNewVariant(exercise.solution, exercise.id);
    evolutionFailures++;
    const withoutDirectives = solution.replace(/^\s*\/\/ @ts-expect-error[^\n]*\n/gm, '');
    assert.equal(diagnostics(withoutDirectives).length, 3, 'All three invalid constructions must be rejected.');
    // Correct current messages are insufficient if the compiler misses a new case.
    const silentFallback = exercise.solution.replace('return assertNever(', 'return String(');
    assert.equal(execute(silentFallback + '\n' + exercise.tests), execute(solution));
    assert.throws(() => checkExercise(silentFallback, exercise), /must fail at a never check/);
    // Also accept an assignment-based never check, not only the helper shown here.
    const assignment = exercise.solution.replace(/return assertNever\((result|job)\);/,
      'const rest: never = $1;\n      throw new Error(String(rest));');
    checkExercise(assignment, exercise);
  }
  for (const section of ['prompt', 'answer'] as const) {
    for (const block of fences(exercise[section] ?? '')) {
      if (block.lang !== 'ts') continue;
      if (exercise.id === 'break-does-not-eliminate') {
        const errors = diagnostics(block.code);
        assert.deepEqual(errors.map(item => item.code), [2322]);
        expectedErrors++;
        // Verify both model-answer repairs.
        const returnRepair = block.code.replaceAll('break;', 'return;');
        check(returnRepair, 'replace breaks with returns');
        assert.equal(execute(returnRepair), 'ok');
        const defaultRepair = block.code.replace(
          '  }\n  const rest: never = result;\n  console.log(rest);',
          '    default:\n      const rest: never = result;\n      console.log(rest);\n  }',
        );
        check(defaultRepair, 'put the check in default');
        assert.equal(execute(defaultRepair), 'ok');
      } else {
        check(block.code, `${exercise.id} ${section}`);
        const actual = execute(block.code);
        if (exercise.id === 'trace-remaining-cases') {
          assert.equal(actual, fences(exercise.answer!).find(item => item.lang === 'text')?.code);
        }
      }
    }
  }
}

// Check boundary cases discussed in prose but omitted from the short printed run.
const noticeCode = blocks.find(block => block.lang === 'ts' && block.meta.includes('Validate a notification'))!.code;
const boundaryChecks = noticeCode + `
for (const raw of [null, 3, {}, { kind: 'completed' }, { kind: 'retry', seconds: -1 },
  { kind: 'retry', seconds: NaN }, { kind: 'retry', seconds: Infinity }]) {
  let rejected = false;
  try { decodeNotice(raw); } catch { rejected = true; }
  if (!rejected) throw new Error('invalid notice accepted');
}
`;
check(boundaryChecks, 'decoder boundary cases');
execute(boundaryChecks);

// Compile small counterexamples for the claims that do not print output.
check(`
type Lookup = { kind: 'found'; name: string } | { kind: 'missing' };
// @ts-expect-error A matching tag does not make the required payload optional.
const incomplete: Lookup = { kind: 'found' };
function impossible(value: never): string { return value; }
// @ts-expect-error undefined is a value, so it cannot inhabit never.
const empty: never = undefined;
function explicitVoid(): void {
  // @ts-expect-error An explicitly void function cannot return a number.
  return 7;
}
const callback: () => void = () => 7;
// @ts-expect-error A caller using the void type cannot use its result as a number.
const numeric: number = callback();
function forever(): never { while (true) {} }
`, 'required payloads, never assignability, and void callbacks');
const missingCode = blocks.find(block => block.lang === 'ts' && block.meta.includes('intentional compiler error'))!.code;
assert.throws(() => execute(missingCode), /Unexpected lookup:.*busy/,
  'Stripping types still leaves the throwing helper in the executed code.');

// Run the displayed commands as commands, not just through the compiler API.
const scratch = mkdtempSync(join(directory, '.verify-'));
try {
  const env = { ...process.env, PATH: join(dirname(ts.sys.getExecutingFilePath()), '../bin') + ':' + process.env.PATH };
  const shell = (command: string) => spawnSync('/bin/zsh', ['-e', '-c', command], {
    cwd: scratch, env, encoding: 'utf8', timeout: 120_000,
  });
  const example = blocks.find(block => block.lang === 'ts' && block.meta.includes('An exhaustive lookup handler'))!;
  const missing = blocks.find(block => block.meta.includes('intentional compiler error'))!;
  writeFileSync(join(scratch, 'example.ts'), example.code);
  writeFileSync(join(scratch, 'missing-case.ts'), missing.code);
  symlinkSync(join(directory, 'verify.ts'), join(scratch, 'verify.ts'));
  for (let i = 0; i < blocks.length; i++) {
    if (blocks[i].lang !== 'bash') continue;
    if (blocks[i].code.startsWith('node verify.ts')) {
      writeFileSync(join(scratch, 'example.ts'), exercises.find(item => item.id === 'repair-silent-fallback')!.solution!);
    }
    const result = shell(blocks[i].code);
    assert.equal(result.status, 0, result.stderr || String(result.error));
    assert.equal(result.stderr, '');
    assert.equal(result.stdout.trimEnd(), blocks[i + 1]?.code, blocks[i].meta);
    console.log(`${blocks[i].meta.trim()}:\n${result.stdout.trimEnd()}`);
  }
  const command = blocks.find(block => block.lang === 'bash' && block.code.includes('tsc --version'))!.code
    .split('\n').find(line => line.includes('--noEmit '))!.replace('example.ts', 'missing-case.ts');
  const result = shell(command);
  assert.equal(result.status, 2, result.stderr);
  assert.ok(result.stdout.includes(blocks[blocks.indexOf(missing) + 1].code));
  console.log(`Intentional tsc failure (exit 2):\n${result.stdout.trimEnd()}`);
  for (const exercise of exercises.filter(item => item.tests)) {
    for (const kind of ['solution', 'starter'] as const) {
      writeFileSync(join(scratch, 'example.ts'), exercise[kind]!);
      const result = shell(`node verify.ts ${exercise.id} example.ts`);
      assert.equal(result.status, kind === 'solution' ? 0 : 1, result.stderr);
      if (kind === 'solution') assert.equal(result.stdout.trimEnd(), checkExercise(exercise.solution!, exercise));
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log(`Verified with TypeScript ${ts.version} and Node ${process.version}.`);
console.log(`${runnableCount} runnable cells; ${quizSamples} quiz samples; ${expectedErrors} intentional compiler errors.`);
console.log(`${solutionCount} solutions pass; ${starterFailures} starters fail; ${evolutionFailures} added-variant checks fail as intended.`);
