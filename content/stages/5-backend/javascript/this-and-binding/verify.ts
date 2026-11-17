// Run from the repository root with Node.js 26.8.1; writes no files.
// No arguments: verify lesson cells, quiz outputs, and exercise solutions/starters.
// With an exercise ID and a file: test that learner solution against its YAML tests.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parse } from 'yaml';
import { transform } from 'sucrase';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const exercises = parse(read('exercises.yaml')).exercises;
const questions = parse(read('quiz.yaml')).questions;

function capture(code, label) {
  const output = [];
  const context = vm.createContext({
    console: { log: (...args) => output.push(args.map(String).join(' ')) },
  });
  const result = new vm.Script(code, { filename: label }).runInContext(context, { timeout: 1000 });
  return { output, result };
}

function fences(source) {
  return [...source.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```\s*$/gm)]
    .map((match) => ({ lang: match[1], meta: match[2], code: match[3].trimEnd() }));
}

async function checkOutput(code, expected, label) {
  const direct = capture(transform(code, { transforms: ['typescript'], production: true }).code, label);
  assert.equal(direct.output.join('\n'), expected.trimEnd(), label + ': direct output');
  // Match the browser runner's strict async-function wrapper and type stripping.
  const transformed = transform(code, { transforms: ['typescript', 'imports'], production: true }).code;
  const wrapped = capture('(async function () {\n"use strict";\n' + transformed + '\n})()', label);
  await wrapped.result;
  assert.equal(wrapped.output.join('\n'), expected.trimEnd(), label + ': wrapped output');
}

function testCode(exercise, code) {
  const names = [...exercise.tests.matchAll(/^function (test_[a-z0-9_]+)\(/gm)].map((match) => match[1]);
  assert(names.length > 0, exercise.id + ': no tests discovered');
  const results = [];
  for (const name of names) {
    try {
      const source = '"use strict";\n' + code + '\n' + exercise.tests + '\n' + name + '();';
      const js = transform(source, { transforms: ['typescript'], production: true }).code;
      capture(js, exercise.id + '/' + name);
      results.push({ name, passed: true });
    } catch (error) {
      results.push({ name, passed: false, message: error.message });
    }
  }
  return results;
}

const args = process.argv.slice(2);
if (args.length) {
  assert.equal(args.length, 2, 'Usage: node verify.ts <exercise-id> <solution-file>');
  const exercise = exercises.find((item) => item.id === args[0] && item.tests);
  assert(exercise, 'Unknown coding exercise: ' + args[0]);
  const results = testCode(exercise, readFileSync(args[1], 'utf8'));
  for (const result of results) {
    console.log((result.passed ? 'PASS ' : 'FAIL ') + result.name + (result.message ? ': ' + result.message : ''));
  }
  process.exitCode = results.every((result) => result.passed) ? 0 : 1;
} else {
  const blocks = fences(read('index.mdx'));
  let cells = 0;
  let traceCell = '';
  const stepperCopies: string[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (!['ts', 'js', 'javascript'].includes(block.lang)) continue;
    if (block.lang === 'js' && !/\brun\b/.test(block.meta)) {
      // Stepper display copies must match the trace cell exactly.
      stepperCopies.push(block.code);
      continue;
    }
    assert(/\brun\b/.test(block.meta), 'An executable cell must be runnable');
    if (block.meta.includes('trace-receiver.ts')) traceCell = block.code;
    assert.equal(blocks[i + 1]?.lang, 'output', 'Every executable cell needs its output');
    await checkOutput(block.code, blocks[i + 1].code, 'cell ' + (++cells));
  }
  assert(cells > 0, 'No lesson cells discovered');
  assert(stepperCopies.length > 0 && stepperCopies.every((code) => code === traceCell), 'Stepper code must equal trace-receiver.ts');

  let quizPrograms = 0;
  for (const question of questions) {
    if (question.type !== 'output') continue;
    const correct = question.options.filter((option) => option.correct);
    assert.equal(correct.length, 1, question.id + ': expected one correct option');
    await checkOutput(question.code, correct[0].text, question.id);
    quizPrograms += 1;
  }

  let readingPrograms = 0;
  let testedExercises = 0;
  let testCount = 0;
  for (const exercise of exercises) {
    if (exercise.kind === 'code-reading') {
      const program = fences(exercise.prompt).find((block) => block.lang === 'ts');
      const expected = fences(exercise.answer).find((block) => block.lang === 'text');
      assert(program && expected, exercise.id + ': missing program or expected output');
      await checkOutput(program.code, expected.code, exercise.id);
      readingPrograms += 1;
    }
    if (!exercise.tests) continue;
    const solution = testCode(exercise, exercise.solution);
    const starter = testCode(exercise, exercise.starter);
    assert(solution.every((result) => result.passed), exercise.id + ': solution failed ' + JSON.stringify(solution));
    assert(starter.some((result) => !result.passed), exercise.id + ': starter unexpectedly passed');
    testedExercises += 1;
    testCount += solution.length;
  }
  assert(testedExercises > 0, 'No coding exercises tested');
  console.log('Verified ' + cells + ' lesson cells, ' + quizPrograms + ' quiz outputs, and ' + readingPrograms + ' reading exercises in direct and wrapped execution.');
  console.log('Passed ' + testCount + ' tests across ' + testedExercises + ' solutions; both starters fail.');
}
