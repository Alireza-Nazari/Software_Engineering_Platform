/**
 * Run from the repository root with its existing Node/Playwright dependencies.
 * No generated files are written. Each browser case gets a fresh page.
 * --syntax-only parses all snippets without launching a browser.
 * --example NAME prints that example's real browser output.
 * --assessments checks solutions, rejects starters, and verifies predicted outputs.
 * No arguments runs all examples and assessments.
 */
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { parse } from 'yaml';
import { chromium } from 'playwright';

const here = new URL('.', import.meta.url);
const read = (name) => readFileSync(new URL(name, here), 'utf8');
const mdx = read('index.mdx');
const exercises = parse(read('exercises.yaml')).exercises;
const questions = parse(read('quiz.yaml')).questions;
const examples = Array.from(mdx.matchAll(/```(html|javascript)[^\n]*example="([^"]+)"[^\n]*\n([\s\S]*?)\n```/g),
  match => ({ lang: match[1], id: match[2], code: match[3] }));
const readings = exercises.filter(ex => ex.kind === 'code-reading').map(ex => ({
  id: ex.id,
  code: ex.prompt.match(/```javascript\n([\s\S]*?)\n```/)?.[1],
  expected: ex.answer.match(/```text\n([\s\S]*?)\n```/)?.[1],
}));

function compile(code, filename) {
  if (!code) throw new Error(`Missing executable source: ${filename}`);
  new Script(`(() => {\n${code}\n})()`, { filename });
}

let parsed = 0;
for (const example of examples) {
  const scripts = example.lang === 'html'
    ? Array.from(example.code.matchAll(/<script>([\s\S]*?)<\/script>/g), match => match[1])
    : [example.code];
  if (!scripts.length) throw new Error(`No scripts in ${example.id}`);
  for (const code of scripts) { compile(code, example.id); parsed++; }
}
for (const ex of exercises.filter(ex => ex.tests)) {
  for (const variant of ['solution', 'starter']) {
    compile(`${ex[variant]}\n${ex.tests}`, `${ex.id}/${variant}`);
    parsed++;
  }
  const visibleTests = ex.prompt.match(/```javascript\n([\s\S]*?)\n```/)?.[1];
  if (visibleTests?.trim() !== ex.tests.trim()) throw new Error(`Displayed tests differ: ${ex.id}`);
}
for (const item of [...readings, ...questions.filter(q => q.code)]) {
  compile(item.code, item.id);
  parsed++;
}
console.log(`Syntax: ${parsed} snippets parsed`);

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--syntax-only') process.exit(0);
const selectedId = args[0] === '--example' ? args[1] : null;
if (args.length && !(args[0] === '--assessments' && args.length === 1) && !(selectedId && args.length === 2)) {
  throw new Error('Usage: node verify-dom.ts [--syntax-only | --example NAME | --assessments]');
}
if (selectedId && !examples.some(ex => ex.id === selectedId)) throw new Error(`Unknown example ${selectedId}`);

const browser = await chromium.launch({ headless: true });
console.log(`Browser: Chromium ${browser.version()}`);

async function run(code, lang = 'javascript') {
  const page = await browser.newPage();
  const logs = [];
  const errors = [];
  page.on('console', message => { if (message.type() === 'log') logs.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  try {
    if (lang === 'html') {
      await page.setContent(code);
    } else {
      await page.evaluate(source => { new Function(source)(); }, code);
    }
    if (errors.length) throw new Error(errors.join('\n'));
    return logs.join('\n');
  } finally {
    await page.close();
  }
}

try {
  if (args[0] !== '--assessments') {
    for (const example of examples.filter(ex => !selectedId || ex.id === selectedId)) {
      console.log(`\n[example ${example.id}]\n${await run(example.code, example.lang)}`);
    }
  }
  if (!selectedId) {
    for (const ex of exercises.filter(ex => ex.tests)) {
      const output = await run(`${ex.solution}\n${ex.tests}`);
      console.log(`\n[solution ${ex.id}]\n${output}`);
      let failed = false;
      try { await run(`${ex.starter}\n${ex.tests}`); } catch { failed = true; }
      if (!failed) throw new Error(`Starter unexpectedly passes: ${ex.id}`);
      console.log(`[starter ${ex.id}] rejected by tests`);
    }
    for (const item of [...readings, ...questions.filter(q => q.type === 'output')]) {
      const expected = item.expected ?? item.options.find(option => option.correct)?.text;
      if (expected === undefined) throw new Error(`Missing expected output: ${item.id}`);
      const actual = await run(item.code);
      if (actual !== expected.trimEnd()) {
        throw new Error(`${item.id}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
      }
      console.log(`[predicted output ${item.id}] verified`);
    }
  }
} finally {
  await browser.close();
}
