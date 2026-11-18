// Run from a checkout with the repository's dependencies installed.
// No arguments: check published examples, quiz outputs, solutions, and failing starters.
// With arguments: verify.ts EXERCISE-ID PATH-TO-ANSWER.js
// Answers must be plain JavaScript, without imports or exports.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { format } from 'node:util';
import YAML from 'yaml';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const exercises = YAML.parse(read('exercises.yaml')).exercises;
const normalize = (value) => value.trimEnd().replace(/\r\n/g, '\n');

function execute(code, label) {
  const output = [];
  new Script(code, { filename: label }).runInNewContext({
    assert,
    console: { log: (...values) => output.push(format(...values)) },
  }, { timeout: 2000 });
  return normalize(output.join('\n'));
}

function testResults(exercise, answer) {
  const names = [...exercise.tests.matchAll(/\bfunction\s+(test_\w+)\s*\(/g)].map((match) => match[1]);
  assert.ok(names.length > 0, `${exercise.id}: no tests found`);
  return names.map((name) => {
    try {
      // A fresh context for each test prevents one test's state from affecting another.
      execute(`${answer}\n${exercise.tests}\n${name}();`, `${exercise.id}/${name}`);
      return { name, passed: true };
    } catch (error) {
      return { name, passed: false, message: error.message };
    }
  });
}

function requirePassing(exercise, answer) {
  const results = testResults(exercise, answer);
  for (const result of results) {
    assert.ok(result.passed, `${exercise.id}/${result.name}: ${result.message}`);
  }
  return results.length;
}

const args = process.argv.slice(2);
if (args.length) {
  assert.equal(args.length, 2, 'Usage: node verify.ts EXERCISE-ID PATH-TO-ANSWER.js');
  const exercise = exercises.find((entry) => entry.id === args[0] && entry.tests);
  assert.ok(exercise, `Unknown coding exercise: ${args[0]}`);
  const count = requirePassing(exercise, readFileSync(args[1], 'utf8'));
  console.log(`${exercise.id}: ${count} tests passed.`);
} else {
  const mdx = read('index.mdx');
  const fences = [...mdx.matchAll(/^```([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm)];
  let cells = 0;
  let browserChecks = 0;
  let browserStarters = 0;
  const browserExercises = new Map([
    ['Repair Basket: browser tests', 'repair-basket'],
    ['Build Tally: browser tests', 'build-tally'],
  ]);
  for (let index = 0; index < fences.length; index += 1) {
    const fence = fences[index];
    if (!/^ts\s+run\b/.test(fence[1])) continue;
    const expected = fences[index + 1];
    assert.equal(expected?.[1], 'output', `Runnable cell ${cells + 1} needs output`);
    const title = /title="([^"]+)"/.exec(fence[1])?.[1] ?? `cell ${cells + 1}`;
    assert.equal(execute(fence[2], title), normalize(expected[2]), title);
    if (browserExercises.has(title)) {
      const exercise = exercises.find((entry) => entry.id === browserExercises.get(title));
      const answerRegion = /\/\/ Your answer starts here\.[\s\S]*?\/\/ Your answer ends here\./;
      assert.match(fence[2], answerRegion, `${title}: missing editable answer markers`);
      const solved = fence[2].replace(answerRegion, () => exercise.solution);
      const results = execute(solved, `${title}/solution`).split('\n');
      assert.equal(results.length, 4, `${title}: expected four browser checks`);
      assert.ok(results.every((line) => line.startsWith('PASS: ')), `${title}: ${results.join('; ')}`);
      assert.match(expected[2], /^FAIL: /m, `${title}: starter should fail`);
      browserChecks += results.length;
      browserStarters += 1;
    }
    cells += 1;
  }

  const questions = YAML.parse(read('quiz.yaml')).questions;
  let quizOutputs = 0;
  for (const question of questions) {
    if (question.type !== 'output') continue;
    const correct = question.options.filter((option) => option.correct);
    assert.equal(correct.length, 1, `${question.id}: expected one correct option`);
    assert.equal(execute(question.code, question.id), normalize(correct[0].text), question.id);
    quizOutputs += 1;
  }

  let readings = 0;
  let tests = 0;
  let rejectedStarters = 0;
  for (const exercise of exercises) {
    if (exercise.tests) {
      tests += requirePassing(exercise, exercise.solution);
      assert.ok(testResults(exercise, exercise.starter).some((result) => !result.passed),
        `${exercise.id}: the starter unexpectedly passed every test`);
      rejectedStarters += 1;
    }
    const examples = [...exercise.prompt.matchAll(/```javascript\n([\s\S]*?)```/g)];
    for (const example of examples) {
      const output = execute(example[1], exercise.id);
      if (exercise.kind === 'code-reading') {
        const expected = /```text\n([\s\S]*?)```/.exec(exercise.answer);
        assert.ok(expected, `${exercise.id}: missing model output`);
        assert.equal(output, normalize(expected[1]), exercise.id);
      }
      readings += 1;
    }
  }
  assert.equal(browserStarters, browserExercises.size, 'Missing browser exercise cells');
  const summary = [
    `${cells} runnable examples, ${quizOutputs} quiz outputs, ${readings} exercise snippets verified.`,
    `${tests} solution tests passed; ${rejectedStarters} starters correctly failed.`,
    `${browserChecks} browser solution checks passed; ${browserStarters} browser starters correctly failed.`,
  ].join('\n');
  assert.ok(mdx.includes('```output\n' + summary + '\n```'), 'Update the published verifier summary in index.mdx');
  console.log(summary);
}
