import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
import { parse } from 'yaml';
import { chromium } from '@playwright/test';
import { JSDOM, VirtualConsole } from 'jsdom';
import { buildLab, directory, lessonDirectory, outputDirectory, fences } from './lab.mjs';

mkdirSync(outputDirectory, { recursive: true });
const exercises = parse(readFileSync(join(lessonDirectory, 'exercises.yaml'), 'utf8')).exercises;
const questions = parse(readFileSync(join(lessonDirectory, 'quiz.yaml'), 'utf8')).questions;
const option = (name) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

function execute(code) {
  const lines = [];
  const context = vm.createContext({ console: { log: (...args) => lines.push(args.join(' ')) } });
  const js = ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  vm.runInContext(`"use strict";\n${js}`, context, { timeout: 2000 });
  return { output: lines.join('\n'), context };
}

function runTests(code, tests) {
  const names = [...tests.matchAll(/function (test_\w+)\(/g)].map(match => match[1]);
  assert(names.length > 0, 'No tests found');
  const calls = names.map(name => `
    try { ${name}(); __results.push({ name: '${name}', passed: true }); }
    catch (error) { __results.push({ name: '${name}', passed: false, error: String(error) }); }
  `).join('\n');
  return execute(`${code}\n${tests}\nvar __results = [];\n${calls}`).context.__results;
}

function checkTypes(paths) {
  const program = ts.createProgram(paths, {
    strict: true, noEmit: true, skipLibCheck: true,
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    moduleDetection: ts.ModuleDetectionKind.Force,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: file => file,
      getCurrentDirectory: () => directory,
      getNewLine: () => '\n',
    }));
  }
}

const exerciseId = option('exercise');
if (exerciseId) {
  const exercise = exercises.find(ex => ex.id === exerciseId && ex.tests);
  assert(exercise, `Unknown coding exercise: ${exerciseId}`);
  assert(option('answer'), 'Supply --answer=answer.ts');
  const answer = readFileSync(resolve(option('answer')), 'utf8');
  const file = join(outputDirectory, 'answer-check.ts');
  writeFileSync(file, `${answer}\n${exercise.tests}\nexport {};\n`);
  checkTypes([file]);
  const results = runTests(answer, exercise.tests);
  for (const result of results) console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.name}${result.error ? ': ' + result.error : ''}`);
  process.exit(results.every(result => result.passed) ? 0 : 1);
}

const { markdown, files } = await buildLab();
const typePaths = files.map(file => join(outputDirectory, /title="([a-z]+\.tsx)"/.exec(file.meta)[1]));
typePaths.push(join(outputDirectory, 'entry.tsx'));
let snippetNumber = 0;
function addTypeCheck(code) {
  const file = join(outputDirectory, `snippet-${++snippetNumber}.ts`);
  writeFileSync(file, code + '\nexport {};\n');
  typePaths.push(file);
}
const blocks = fences(markdown);
let cells = 0;
for (let i = 0; i < blocks.length; i++) {
  const block = blocks[i];
  if (block.lang !== 'ts' || !/\brun\b/.test(block.meta)) continue;
  assert.equal(blocks[i + 1]?.lang, 'output');
  assert.equal(execute(block.code).output, blocks[i + 1].code);
  addTypeCheck(block.code);
  cells++;
}
let quizOutputs = 0;
for (const question of questions.filter(question => question.type === 'output')) {
  assert.equal(execute(question.code).output, question.options.find(option => option.correct).text);
  addTypeCheck(question.code);
  quizOutputs++;
}
for (const exercise of exercises.filter(exercise => exercise.kind === 'code-reading')) {
  for (const block of fences(exercise.prompt).filter(block => block.lang === 'ts')) {
    assert.equal(execute(block.code).output, '2');
    addTypeCheck(block.code);
  }
}
let solutionTests = 0;
let failingStarters = 0;
const exerciseReports = [];
for (const exercise of exercises.filter(exercise => exercise.tests)) {
  const solution = runTests(exercise.solution, exercise.tests);
  assert(solution.every(result => result.passed), JSON.stringify(solution));
  const starter = runTests(exercise.starter, exercise.tests);
  assert(starter.some(result => !result.passed), `${exercise.id}: starter unexpectedly passes`);
  solutionTests += solution.length;
  failingStarters++;
  exerciseReports.push(`${exercise.id}: solution ${solution.length}/${solution.length} passed; starter ${starter.filter(result => !result.passed).length}/${starter.length} failed.`);
  addTypeCheck(exercise.solution + '\n' + exercise.tests);
  addTypeCheck(exercise.starter + '\n' + exercise.tests);
}
checkTypes(typePaths);
console.log(`TypeScript: ${typePaths.length} files passed strict checking.`);
console.log(`Outputs: ${cells} cells, ${quizOutputs} quiz questions, 1 reading exercise passed.`);
console.log(`Exercises: ${solutionTests} solution tests passed; ${failingStarters} starters failed as expected.`);
for (const report of exerciseReports) console.log(report);

// Treat the visible TSX output blocks as assertions, just like runnable cells.
const panelOutputs = new Map();
for (const file of files) {
  const id = /title="([a-z]+)\.tsx"/.exec(file.meta)[1];
  const output = blocks.find(block => block.lang === 'text' && block.meta === ` title="${id} output"`);
  assert(output, `Missing displayed output for ${id}`);
  panelOutputs.set(id, output.code);
}

// Execute React DOM and real event handlers even when an OS browser is unavailable.
const domErrors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => domErrors.push(error.message));
virtualConsole.on('error', message => domErrors.push(String(message)));
const dom = new JSDOM(readFileSync(join(outputDirectory, 'index.html'), 'utf8'), {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
});
async function waitUntil(predicate) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error('React DOM update did not complete');
}
try {
  const document = dom.window.document;
  await waitUntil(() => document.querySelector('#redux p'));
  for (const id of ['local', 'context', 'zustand', 'redux']) {
    const paragraph = document.querySelector(`#${id} p`);
    const initial = paragraph.textContent;
    assert.equal(paragraph.textContent, 'Summary: 1 seats, 15 credits');
    document.querySelector(`#${id} button`).click();
    const seats = id === 'local' ? 3 : 2;
    await waitUntil(() => paragraph.textContent === `Summary: ${seats} seats, ${seats * 15} credits`);
    assert.equal(`${initial}\n${paragraph.textContent}`, panelOutputs.get(id), `${id}: displayed output differs`);
    console.log(`${id}: Summary: 1 seats, 15 credits -> ${paragraph.textContent}`);
    assert(document.querySelector(`#${id} button`).textContent.includes(`seats: ${seats}`));
  }
  const { useBooking, store, bookingSlice } = dom.window.bookingLab;
  const oldZustand = useBooking.getState();
  oldZustand.togglePanel();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(document.querySelector('#zustand p').textContent, 'Summary: 2 seats, 30 credits');
  oldZustand.add();
  await waitUntil(() => document.querySelector('#zustand p').textContent === 'Summary: 3 seats, 45 credits');
  assert.equal(oldZustand.seats, 2);
  assert.equal(useBooking.getState().panelOpen, true);
  assert.equal(oldZustand.add, useBooking.getState().add);
  const oldRedux = store.getState();
  store.dispatch(bookingSlice.actions.seatsAdded());
  await waitUntil(() => document.querySelector('#redux p').textContent === 'Summary: 3 seats, 45 credits');
  assert.equal(oldRedux.booking.seats, 2);
  assert.notEqual(oldRedux.booking, store.getState().booking);
  store.dispatch(bookingSlice.actions.reset());
  await waitUntil(() => document.querySelector('#redux p').textContent === 'Summary: 1 seats, 15 credits');
  assert.deepEqual(domErrors, []);
  console.log('React DOM: four panels, immutable snapshots, retained fields, and reset passed (jsdom).');
} finally {
  dom.window.close();
}
if (!process.argv.includes('--browser')) {
  console.log('Real-browser layout checks: npm run verify:browser');
  process.exit(0);
}

// Keep browser profiles and artifacts within the lesson's ignored directory.
const browserTemp = join(outputDirectory, 'browser-tmp');
mkdirSync(browserTemp, { recursive: true });
process.env.TMPDIR = browserTemp;
process.env.TMP = browserTemp;
process.env.TEMP = browserTemp;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  for (const width of [1440, 390]) {
    for (const colorScheme of ['light', 'dark']) {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme });
      await page.goto(pathToFileURL(join(outputDirectory, 'index.html')).href);
      await page.locator('#redux p').waitFor();
      for (const id of ['local', 'context', 'zustand', 'redux']) {
        const summary = page.locator(`#${id} p`);
        assert.equal(await summary.textContent(), 'Summary: 1 seats, 15 credits');
        await page.locator(`#${id} button`).click();
        const seats = id === 'local' ? 3 : 2;
        await page.waitForFunction(({ id, seats }) => document.querySelector(`#${id} p`)?.textContent === `Summary: ${seats} seats, ${seats * 15} credits`, { id, seats });
        assert((await page.locator(`#${id} button`).textContent()).includes(`seats: ${seats}`));
      }
      const storeEvidence = await page.evaluate(() => {
        const { useBooking, store, bookingSlice } = window.bookingLab;
        const previousZustand = useBooking.getState();
        previousZustand.togglePanel();
        previousZustand.add();
        const previousRedux = store.getState();
        store.dispatch(bookingSlice.actions.seatsAdded());
        const nextRedux = store.getState();
        store.dispatch(bookingSlice.actions.reset());
        return {
          oldZustandSeats: previousZustand.seats,
          newZustandSeats: useBooking.getState().seats,
          preservedAction: previousZustand.add === useBooking.getState().add,
          panelOpen: useBooking.getState().panelOpen,
          oldReduxSeats: previousRedux.booking.seats,
          newReduxSeats: nextRedux.booking.seats,
          resetReduxSeats: store.getState().booking.seats,
          replacedBooking: previousRedux.booking !== nextRedux.booking,
        };
      });
      assert.deepEqual(storeEvidence, {
        oldZustandSeats: 2, newZustandSeats: 3, preservedAction: true, panelOpen: true,
        oldReduxSeats: 2, newReduxSeats: 3, resetReduxSeats: 1, replacedBooking: true,
      });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Horizontal page overflow');
      await page.screenshot({ path: join(outputDirectory, `lab-${width}-${colorScheme}.png`), fullPage: true });
    }
  }
  assert.deepEqual(failures, []);
  console.log('Browser: all four panels passed at 1440px and 390px in light and dark themes.');
  console.log('Snapshots, store reset, retained fields, and page width checks passed.');
} finally {
  await browser.close();
}
