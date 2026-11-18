/**
 * Lesson-local JavaScript checks. Run with Node.js 26.8.1 (the version the lesson outputs were checked with).
 * No arguments: verify lesson outputs, quiz snippets, solutions, and starter failures.
 * With arguments: check-exercises.ts <exercise-id> <answer.js>
 * The answer file contains plain JavaScript function declarations, without imports.
 * Uses the repository's installed yaml dependency and writes no files.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, Script } from 'node:vm';
import { parse } from 'yaml';

const directory = new URL('./', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, directory), 'utf8');
const normalize = (value: string) => value.split('\n').map((line) => line.trimEnd()).join('\n').trimEnd();

type Exercise = {
  id: string;
  kind: string;
  starter?: string;
  solution?: string;
  tests?: string;
  answer?: string;
};
type Question = {
  id: string;
  type: string;
  code?: string;
  options?: { text: string; correct?: boolean }[];
};
const exercises: Exercise[] = parse(read('exercises.yaml')).exercises;
const questions: Question[] = parse(read('quiz.yaml')).questions;

function capture(code: string, label: string): string {
  const output: string[] = [];
  const context = createContext({
    console: { log: (...values: unknown[]) => output.push(values.map(String).join(' ')) },
  });
  new Script(code, { filename: label }).runInContext(context, { timeout: 2000 });
  return normalize(output.join('\n'));
}

function compare(actual: string, expected: string, label: string): void {
  if (normalize(actual) !== normalize(expected)) {
    throw new Error(`${label}: output differs\nExpected: ${JSON.stringify(normalize(expected))}\nActual:   ${JSON.stringify(normalize(actual))}`);
  }
}

function checkTests(code: string, exercise: Exercise): { count: number; failures: string[] } {
  const tests = exercise.tests ?? '';
  const names = [...tests.matchAll(/^function (test_\w+)\(/gm)].map((match) => match[1]);
  if (!names.length) throw new Error(`${exercise.id}: no test functions`);
  const context = createContext({ console: { log() {} }, __SKIP_TEST_RUN__: true });
  // Load errors are distinct from a starter failing the behavioral assertions.
  new Script(`${code}\n${tests}`, { filename: exercise.id }).runInContext(context, { timeout: 2000 });
  const failures: string[] = [];
  for (const name of names) {
    try {
      new Script(`${name}()`, { filename: name }).runInContext(context, { timeout: 2000 });
    } catch (error) {
      failures.push(`${name}: ${String(error)}`);
    }
  }
  return { count: names.length, failures };
}

function verifyLesson(): void {
  const mdx = read('index.mdx');
  const cells = [...mdx.matchAll(/^```ts run[^\n]*\n([\s\S]*?)^```\n\n```output\n([\s\S]*?)^```/gm)];
  const runnableCount = [...mdx.matchAll(/^```ts run\b/gm)].length;
  if (!cells.length || cells.length !== runnableCount) throw new Error('A runnable cell is missing its output block.');
  cells.forEach((cell, index) => compare(capture(cell[1], `cell-${index + 1}`), cell[2], `cell-${index + 1}`));

  let quizCount = 0;
  for (const question of questions) {
    if (question.type !== 'output') continue;
    const correct = question.options?.filter((option) => option.correct) ?? [];
    if (correct.length !== 1 || !question.code) throw new Error(`${question.id}: invalid output question`);
    compare(capture(question.code, question.id), correct[0].text, question.id);
    quizCount += 1;
  }

  let readingCount = 0;
  let solutionCount = 0;
  let starterCount = 0;
  for (const exercise of exercises) {
    if (exercise.kind === 'code-reading' && exercise.starter) {
      const expected = exercise.answer?.match(/```text\n([\s\S]*?)\n```/)?.[1];
      if (!expected) throw new Error(`${exercise.id}: no expected reading output`);
      compare(capture(exercise.starter, exercise.id), expected, exercise.id);
      readingCount += 1;
    }
    if (!exercise.tests) continue;
    if (!exercise.solution || !exercise.starter) throw new Error(`${exercise.id}: missing solution or starter`);
    const solution = checkTests(exercise.solution, exercise);
    if (solution.failures.length) throw new Error(`${exercise.id} solution:\n${solution.failures.join('\n')}`);
    solutionCount += 1;
    const starter = checkTests(exercise.starter, exercise);
    if (!starter.failures.length) throw new Error(`${exercise.id}: starter unexpectedly passes every test`);
    starterCount += 1;
  }
  if (starterCount !== 2) throw new Error('Expected two checked exercise starters.');
  const summary = `Verified ${cells.length} cells, ${quizCount} quiz snippets, ${readingCount} reading exercise, and ${solutionCount} exercise solutions; both starters fail.`;
  const documentedSummary = mdx.match(/^Verified \d+ cells, .+$/m)?.[0];
  if (!documentedSummary) throw new Error('Missing checker summary in the lesson.');
  compare(summary, documentedSummary, 'checker summary');
  console.log(summary);
}

try {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    verifyLesson();
  } else {
    if (args.length !== 2) throw new Error(`Usage: node ${fileURLToPath(import.meta.url)} <exercise-id> <answer.js>`);
    const [id, file] = args;
    const exercise = exercises.find((item) => item.id === id && item.tests);
    if (!exercise) throw new Error(`Unknown coding exercise: ${id}. Choose positive-values or independent-range.`);
    const result = checkTests(readFileSync(file, 'utf8'), exercise);
    if (result.failures.length) {
      console.error(result.failures.join('\n'));
      process.exitCode = 1;
    } else {
      console.log(`${id}: ${result.count} tests passed.`);
    }
  }
} catch (error) {
  console.error(String(error));
  process.exitCode = 1;
}
