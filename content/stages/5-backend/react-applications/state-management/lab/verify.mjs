import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { parse } from 'yaml';
import { build } from 'esbuild';
import { createStore } from 'zustand/vanilla';
import { JSDOM, VirtualConsole } from 'jsdom';
import { buildLab, directory, lessonDirectory, outputDirectory, fences } from './lab.mjs';

mkdirSync(outputDirectory, { recursive: true });
const exercises = parse(readFileSync(join(lessonDirectory, 'exercises.yaml'), 'utf8')).exercises;
const questions = parse(readFileSync(join(lessonDirectory, 'quiz.yaml'), 'utf8')).questions;
const option = (name) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

function execute(code, bindings = {}) {
  const lines = [];
  const context = vm.createContext({ ...bindings, console: { log: (...args) => lines.push(args.join(' ')) } });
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

const typeOptions = {
  strict: true, noEmit: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  moduleDetection: ts.ModuleDetectionKind.Force,
  jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
};
function checkTypes(paths) {
  const program = ts.createProgram(paths, typeOptions);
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
const fragment = title => {
  const block = blocks.find(block => block.meta.includes(`title="${title}"`));
  assert(block, `Missing teaching fragment: ${title}`);
  return block.code;
};

// Run the exact static fragments inside the component scope they illustrate.
const handlers = blocks.filter(block => block.lang === 'tsx' && block.meta.includes('title="addTwo: current handler"'));
assert.equal(handlers.length, 6);
const reducer = files.find(file => file.meta.includes('context.tsx')).code.match(/function reducer\([^]*?\n\}/)?.[0];
assert(reducer);
const teachingCode = `
import { createContext, useContext, useReducer, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
${fragment('A help panel owns its flag')}
${fragment('A picker renders props and calls a handler')}
${fragment('Provide a count to descendants')}
type Action = { type: 'added' } | { type: 'reset' };
${reducer}
function FragmentCounter() {
  ${fragment('Remember one count')}
  ${fragment('Calculate from pending state')}
  return <SeatPicker seats={seats} onAdd={addOne} />;
}
function ReducerCounter() {
  ${fragment('Request a reducer transition')}
  return <SeatPicker seats={seats} onAdd={addOne} />;
}
function ContextReader() { return <span>{useContext(BookingContext)}</span>; }
function ProviderCounter() {
  ${fragment('Remember one count')}
  ${fragment('Calculate from pending state')}
  return <BookingProvider seats={seats}>
    <button onClick={addOne}>Context seats: <ContextReader /></button>
  </BookingProvider>;
}
const records: { step: number; snapshot: number; before: string | null; during: string | null }[] = [];
${handlers.map((handler, i) => `
function Step${i}() {
  ${fragment('Remember one count')}
  ${handler.code}
  return <button id="step-${i}" onClick={() => {
    const before = document.getElementById('step-${i}')!.textContent;
    addTwo();
    records.push({ step: ${i}, snapshot: seats, before, during: document.getElementById('step-${i}')!.textContent });
  }}>Seats: {seats}</button>;
}`).join('\n')}
const root = document.createElement('div');
root.id = 'teaching-checks';
document.body.append(root);
createRoot(root).render(<>
  <section id="help-fragment"><HelpPanel /></section>
  <section id="state-fragment"><FragmentCounter /></section>
  <section id="reducer-fragment"><ReducerCounter /></section>
  <section id="provider-fragment"><ProviderCounter /></section>
  ${handlers.map((_, i) => `<Step${i} />`).join('\n')}
</>);
Object.assign(window, { teachingChecks: { records } });
`;
const teachingPath = join(outputDirectory, 'teaching-checks.tsx');
writeFileSync(teachingPath, teachingCode);
typePaths.push(teachingPath);

// The package-free cell and real Zustand must demonstrate the same selections.
const selectorCell = fragment('Selector skips unrelated updates');
const realSelectorCode = selectorCell.replace(/^type State[^]*?(?=function subscribeSelected)/, `
import { createStore } from 'zustand/vanilla';
const store = createStore(() => ({ seats: 1, panelOpen: false }));
type State = ReturnType<typeof store.getState>;
`).replace('togglePanel();\nadd();', `togglePanel();
if (wholeCalls !== 1 || seatsCalls !== 0) throw new Error('Panel updates must skip the seats listener');
add();`);
assert.equal(execute(realSelectorCode.replace("import { createStore } from 'zustand/vanilla';", '') + `
add();
if (Number(wholeCalls) !== 2 || Number(seatsCalls) !== 1) throw new Error('Unsubscribe must remove both listeners');
`, { createStore }).output, 'Whole-store listener calls: 2\nSeats-selector listener calls: 1');
addTypeCheck(realSelectorCode);

const zustandSource = readFileSync(join(directory, 'node_modules/zustand/react.js'), 'utf8');
assert(zustandSource.includes(fragment('Excerpt of zustand@5.1.0 react.js (useSyncExternalStore call)')));
assert.equal(JSON.parse(readFileSync(join(directory, 'node_modules/zustand/package.json'))).version, '5.1.0');
const reduxSource = readFileSync(join(directory, 'node_modules/react-redux/dist/react-redux.mjs'), 'utf8');
assert(reduxSource.includes('import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector.js"'));
assert(reduxSource.includes('const selectedState = useSyncExternalStoreWithSelector('));
assert.equal(JSON.parse(readFileSync(join(directory, 'node_modules/react-redux/package.json'))).version, '9.3.1');
const selectorShim = readFileSync(join(directory, 'node_modules/use-sync-external-store/cjs/use-sync-external-store-with-selector.development.js'), 'utf8');
assert(selectorShim.includes('useSyncExternalStore = React.useSyncExternalStore'));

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
const typoPath = join(outputDirectory, 'action-typo.ts');
writeFileSync(typoPath, "import { bookingSlice } from './redux';\nbookingSlice.actions.seatAdded();\n");
const typoDiagnostics = ts.getPreEmitDiagnostics(ts.createProgram([typoPath], typeOptions));
assert.equal(typoDiagnostics.length, 1);
assert([2339, 2551].includes(typoDiagnostics[0].code));
assert(ts.flattenDiagnosticMessageText(typoDiagnostics[0].messageText, ' ').includes('seatAdded'));
console.log(`TypeScript: ${typePaths.length} files passed strict checking.`);
console.log('Redux action typo: seatAdded rejected by TypeScript.');
console.log('Zustand 5.1.0: whole-store 2, seats-selector 1; unsubscribe passed.');
console.log('Sources: Zustand excerpt and React-Redux 9.3.1 subscription path matched.');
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

// Execute the displayed React examples and real event handlers in jsdom.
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
  const teachingBundle = await build({
    entryPoints: [teachingPath], bundle: true, write: false, format: 'iife',
    platform: 'browser', jsx: 'automatic', logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"development"' },
  });
  dom.window.eval(teachingBundle.outputFiles[0].text);
  await waitUntil(() => document.querySelector('#step-5'));
  for (const [id, initial, next] of [
    ['help-fragment', 'Help: false', 'Help: true'],
    ['state-fragment', 'Add one (seats: 1)', 'Add one (seats: 2)'],
    ['reducer-fragment', 'Add one (seats: 1)', 'Add one (seats: 2)'],
    ['provider-fragment', 'Context seats: 1', 'Context seats: 2'],
  ]) {
    const button = document.querySelector(`#${id} button`);
    assert.equal(button.textContent, initial);
    button.click();
    await waitUntil(() => button.textContent === next);
  }
  for (let i = 0; i < handlers.length; i++) {
    const button = document.querySelector(`#step-${i}`);
    assert.equal(button.textContent, 'Seats: 1');
    button.click();
    await waitUntil(() => button.textContent === `Seats: ${i < 4 ? 3 : 2}`);
    const record = dom.window.teachingChecks.records[i];
    assert.equal(record.step, i);
    assert.equal(record.snapshot, 1);
    assert.equal(record.before, 'Seats: 1');
    assert.equal(record.during, 'Seats: 1');
  }
  console.log('Teaching fragments: six snippets and six Stepper handlers passed (batched results 3 and 2).');
  await waitUntil(() => document.querySelector('#redux p'));
  for (const id of ['local', 'context', 'zustand', 'redux']) {
    const paragraph = document.querySelector(`#${id} p`);
    const initial = paragraph.textContent;
    assert.equal(paragraph.textContent, 'Seats: 1, credits: 15');
    document.querySelector(`#${id} button`).click();
    const seats = id === 'local' ? 3 : 2;
    await waitUntil(() => paragraph.textContent === `Seats: ${seats}, credits: ${seats * 15}`);
    assert.equal(`${initial}\n${paragraph.textContent}`, panelOutputs.get(id), `${id}: displayed output differs`);
    console.log(`${id}: Seats: 1, credits: 15 -> ${paragraph.textContent}`);
    assert(document.querySelector(`#${id} button`).textContent.includes(`seats: ${seats}`));
  }
  const { useBooking, store, bookingSlice } = dom.window.bookingLab;
  const oldZustand = useBooking.getState();
  oldZustand.togglePanel();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(document.querySelector('#zustand p').textContent, 'Seats: 2, credits: 30');
  oldZustand.add();
  await waitUntil(() => document.querySelector('#zustand p').textContent === 'Seats: 3, credits: 45');
  assert.equal(oldZustand.seats, 2);
  assert.equal(useBooking.getState().panelOpen, true);
  assert.equal(oldZustand.add, useBooking.getState().add);
  const oldRedux = store.getState();
  assert.equal(bookingSlice.actions.seatsAdded().type, 'booking/seatsAdded');
  store.dispatch({ type: 'SEATS_ADDED' });
  store.dispatch({ type: 'seats/add' });
  assert.equal(store.getState(), oldRedux, 'Unrecognized string actions leave the booking unchanged');
  store.dispatch(bookingSlice.actions.seatsAdded());
  await waitUntil(() => document.querySelector('#redux p').textContent === 'Seats: 3, credits: 45');
  assert.equal(oldRedux.booking.seats, 2);
  assert.notEqual(oldRedux.booking, store.getState().booking);
  store.dispatch(bookingSlice.actions.reset());
  await waitUntil(() => document.querySelector('#redux p').textContent === 'Seats: 1, credits: 15');
  assert.deepEqual(domErrors, []);
  console.log('React DOM: four panels, immutable snapshots, retained fields, and reset passed (jsdom).');
} finally {
  dom.window.close();
}
