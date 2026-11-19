// Lesson-local checks: no generated files and no server required.
// Run from the repository root. Use --browser for installed Chrome.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { transform } from 'sucrase';
import ts from 'typescript';

const here = dirname(fileURLToPath(import.meta.url));
const lesson = resolve(here, '..');
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const option = name => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const mdx = readFileSync(resolve(lesson, 'index.mdx'), 'utf8');
const labs = [...mdx.matchAll(/```tsx title="([^"]+)"\n([\s\S]*?)\n```\s*```output\n([\s\S]*?)\n```/g)]
  .map(([, title, source, expected]) => ({ title, source, expected }));
assert.equal(labs.length, 5, 'Every React lab must have a transcript');
assert.equal([...mdx.matchAll(/^```tsx\b/gm)].length, labs.length, 'No React block may be skipped');
const cells = [...mdx.matchAll(/```ts run title="([^"]+)"\n([\s\S]*?)\n```\s*```output\n([\s\S]*?)\n```/g)]
  .map(([, title, source, expected]) => ({ title, source, expected }));
assert.equal(cells.length, 1, 'The object cell must have a transcript');
const quiz = parse(readFileSync(resolve(lesson, 'quiz.yaml'), 'utf8')).questions
  .filter(question => question.code).map(question => {
    assert.equal(question.lang, 'ts', 'Quiz code must use the TypeScript runner');
    const correct = question.options.filter(option => option.correct);
    assert.equal(correct.length, 1, 'Output questions must have exactly one correct option');
    return { title: `quiz ${question.id}`, source: question.code, expected: correct[0].text };
  });
const allExercises = parse(readFileSync(resolve(lesson, 'exercises.yaml'), 'utf8')).exercises;
const exercises = allExercises.filter(ex => ex.lang === 'ts' && ex.tests);
const analysisExercise = allExercises.find(ex => ex.id === 'incidental-render');
const analysisSource = analysisExercise?.prompt.match(/```tsx\n([\s\S]*?)\n```/)?.[1];
assert(analysisSource, 'The analysis exercise must include its complete component');
const identityExpected = mdx.match(/```output title="Ref identity"\n([\s\S]*?)\n```/)?.[1];
assert(identityExpected, 'The ref identity probe must have a published transcript');
const chosenId = option('--exercise');
if (chosenId) {
  assert(option('--file'), '--exercise requires --file PATH');
  const chosen = exercises.find(ex => ex.id === chosenId);
  assert(chosen, `Unknown exercise: ${chosenId}`);
  chosen.solution = readFileSync(resolve(option('--file')), 'utf8');
}

// Strict type-checking uses virtual files, so verification writes no source files.
const virtual = new Map();
for (const [index, cell] of [...cells, ...quiz].entries()) {
  virtual.set(resolve(here, `__cell-${index}.ts`), cell.source + '\nexport {};');
}
for (const lab of labs) virtual.set(resolve(here, `__${lab.title}.tsx`), lab.source);
virtual.set(resolve(here, '__incidental-render.tsx'), analysisSource);
for (const ex of exercises) {
  virtual.set(resolve(here, `__${ex.id}-solution.ts`), ex.solution);
  virtual.set(resolve(here, `__${ex.id}-starter.ts`), ex.starter);
}
const compilerOptions = {
  strict: true, noEmit: true, skipLibCheck: true,
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler, jsx: ts.JsxEmit.ReactJSX,
  types: ['react', 'react-dom'],
};
const host = ts.createCompilerHost(compilerOptions);
const read = host.readFile.bind(host);
const exists = host.fileExists.bind(host);
host.readFile = name => virtual.get(name) ?? read(name);
host.fileExists = name => virtual.has(name) || exists(name);
const program = ts.createProgram([...virtual.keys()], compilerOptions, host);
const diagnostics = ts.getPreEmitDiagnostics(program);
assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, {
  getCurrentDirectory: () => process.cwd(), getCanonicalFileName: name => name,
  getNewLine: () => '\n',
}));

const compile = source => transform(source, {
  transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic', production: false,
}).code;
const payload = {
  identityExpected,
  analysis: chosenId ? null : { id: analysisExercise.id, code: compile(analysisSource) },
  cells: chosenId ? [] : [...cells, ...quiz].map(cell => ({ ...cell, code: compile(cell.source) })),
  labs: chosenId ? [] : labs.map(lab => ({ ...lab, code: compile(lab.source) })),
  exercises: exercises.filter(ex => !chosenId || ex.id === chosenId).map(ex => ({
    id: ex.id,
    solution: compile(ex.solution + '\n' + ex.tests),
    starter: chosenId ? null : compile(ex.starter + '\n' + ex.tests),
    tests: [...ex.tests.matchAll(/async function (test_\w+)\(/g)].map(match => match[1]),
  })),
};

// This same function runs in JSDOM and Chrome. Time is controlled explicitly.
async function runChecks(payload, require) {
  const { act, createElement, StrictMode, useRef, useLayoutEffect, useEffect, version } = require('react');
  const { createRoot } = require('react-dom/client');
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const reports = [];
  let root = null;
  let logs = [];
  let nextTimer = 1;
  const timers = new Map();
  const nativeSetTimeout = window.setTimeout;
  const nativeClearTimeout = window.clearTimeout;
  window.setTimeout = (callback, delay) => {
    const id = nextTimer++;
    timers.set(id, { callback, delay });
    return id;
  };
  window.clearTimeout = id => timers.delete(id);
  const assert = (condition, message) => {
    if (!condition) {
      const error = new Error(message);
      error.name = 'LessonAssertionError';
      throw error;
    }
  };
  async function unmount() {
    if (root) await act(async () => root.unmount());
    root = null;
    document.body.replaceChildren();
  }
  async function mount(Component, { strict = true } = {}) {
    await unmount();
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    const element = createElement(Component);
    await act(async () => root.render(strict ? createElement(StrictMode, null, element) : element));
  }
  async function click(text, index = 0) {
    const buttons = [...document.querySelectorAll('button')].filter(button => button.textContent === text);
    assert(buttons[index], `Missing button: ${text} at ${index}`);
    await act(async () => {
      buttons[index].focus();
      buttons[index].click();
    });
  }
  const read = (selector, index = 0) => document.querySelectorAll(selector)[index]?.textContent;
  async function fill(value) {
    const input = document.querySelector('input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  }
  async function fireTimers() {
    const pending = [...timers.values()];
    timers.clear();
    await act(async () => { for (const { callback } of pending) callback(); });
  }
  function evaluate(code, tests = []) {
    const module = { exports: {} };
    const capturedConsole = { log: (...values) => logs.push(values.map(String).join(' ')) };
    const suffix = '\nreturn { Component: module.exports.default, tests: [' +
      tests.map(name => `{ name: ${JSON.stringify(name)}, run: ${name} }`).join(',') + '] };';
    return new Function('require', 'module', 'exports', 'console', 'mount', 'click', 'read', 'assert', code + suffix)(
      require, module, module.exports, capturedConsole, mount, click, read, assert,
    );
  }
  try {
    for (const cell of payload.cells) {
      logs = [];
      evaluate(cell.code);
      assert(logs.join('\n') === cell.expected, `Transcript mismatch for ${cell.title}:\n${logs.join('\n')}`);
      reports.push(`${cell.title}: transcript passed\n${logs.join('\n')}`);
    }
    for (const lab of payload.labs) {
      logs = [];
      const { Component } = evaluate(lab.code);
      await mount(Component);
      if (lab.title === 'ledger') {
        await click('Record'); await click('Record');
        assert(read('p') === 'Snapshot: 0', 'Ref writes must not publish the snapshot');
        await click('Show');
        assert(read('p') === 'Snapshot: 2', 'Show must publish the stored count');
      } else if (lab.title === 'focus') {
        await click('Focus');
        assert(document.activeElement === document.querySelector('input'), 'Search must receive focus');
      } else if (lab.title === 'reminder') {
        await click('Schedule');
        assert(timers.size === 1, 'Schedule must retain one timer');
        assert([...timers.values()][0].delay === 1000, 'Schedule must request a one-second delay');
        assert(read('p') === 'Waiting', 'Schedule must render Waiting');
        await click('Schedule');
        assert(timers.size === 1, 'Repeated Schedule must replace the old timer');
        await click('Cancel');
        assert(timers.size === 0, 'Cancel must release the pending timer');
        await fireTimers();
        assert(read('p') === 'Canceled', 'Canceled timer must not change status');
      } else if (lab.title === 'note') {
        await click('Save');
        assert(read('[role="status"]') === 'Enter a title', 'Missing title must be explained');
        assert(document.activeElement === document.querySelector('input'), 'Missing title must receive focus');
        await fill('Release notes');
        await click('Save');
        assert(read('[role="status"]') === 'Title accepted', 'Valid title must be accepted');
      } else if (lab.title === 'frozen') {
        await click('Total: 0'); await click('Total: 0');
        assert(read('button') === 'Total: 0', 'Bug demonstration must remain frozen');
      }
      assert(logs.join('\n') === lab.expected, `Transcript mismatch for ${lab.title}:\n${logs.join('\n')}`);
      reports.push(`${lab.title}: transcript and behavior passed\n${logs.join('\n')}`);
      if (lab.title === 'ledger') {
        await click('Record'); await click('Show');
        assert(read('p') === 'Snapshot: 3', 'The ref must survive Show causing a render');
        await mount(Component);
        assert(read('p') === 'Snapshot: 0', 'New instances must start fresh');
        await click('Record'); await click('Show');
        assert(read('p') === 'Snapshot: 1', 'A new instance must also reset the hidden ref');
      }
      if (lab.title === 'reminder') {
        await click('Schedule'); await fireTimers();
        assert(read('p') === 'Ready', 'Completing a timeout must update state');
        await click('Schedule'); await unmount();
        assert(timers.size === 0, 'Unmount must cancel the pending timer');
        await mount(() => createElement('div', null, createElement(Component), createElement(Component)));
        await click('Schedule', 0); await click('Schedule', 1);
        assert(timers.size === 2, 'Two reminders must retain separate timers');
        await click('Cancel', 0);
        assert(timers.size === 1, 'Cancel must release only its own timer');
        await fireTimers();
        assert(read('p', 0) === 'Canceled' && read('p', 1) === 'Ready', 'Reminder instances must stay independent');
      }
      await unmount();
    }
    for (const exercise of payload.exercises) {
      assert(exercise.tests.length > 0, `${exercise.id}: no tests found`);
      for (const variant of ['solution', 'starter']) {
        if (!exercise[variant]) continue;
        const { tests } = evaluate(exercise[variant], exercise.tests);
        const failures = [];
        for (const test of tests) {
          try { await test.run(); }
          catch (error) {
            // A missing import or harness error must not count as rejecting a starter.
            if (error.name !== 'LessonAssertionError') throw error;
            failures.push(`${test.name}: ${error.message}`);
          }
          finally { await unmount(); }
        }
        if (variant === 'solution') {
          assert(failures.length === 0, `${exercise.id}: ${failures.join('; ')}`);
          reports.push(`${exercise.id}: solution passed ${tests.length} tests`);
        } else {
          assert(failures.length > 0, `${exercise.id}: starter unexpectedly passed`);
          reports.push(`${exercise.id}: starter rejected by ${failures.length} tests`);
          reports.push(...failures.map(failure => `  ${failure}`));
        }
      }
    }
    if (payload.analysis) {
      const { Component } = evaluate(payload.analysis.code);
      await mount(Component);
      assert(read('output') === 'Total: 0' && read('p') === 'Revision: 0', 'The analysis component must start at zero');
      const trace = [];
      for (const [button, total, revision] of [
        ['Add', 0, 0], ['Add', 0, 0], ['Refresh', 2, 1], ['Add', 2, 1], ['Refresh', 3, 2],
      ]) {
        await click(button);
        assert(read('output') === `Total: ${total}`, `${button}: the displayed total must be ${total}`);
        assert(read('p') === `Revision: ${revision}`, `${button}: the revision must be ${revision}`);
        trace.push(`${button}: ${read('output')}; ${read('p')}`);
      }
      reports.push(`${payload.analysis.id}: unrelated state reveals ref writes\n${trace.join('\n')}`);
      await unmount();
    }
    if (payload.labs.length) {
      // Observe refs after commit; the probe never reads or writes current during render.
      let latest;
      const effectOrder = [];
      function Probe({ start }) {
        const valueRef = useRef(start);
        const nodeRef = useRef(null);
        useLayoutEffect(() => {
          assert(nodeRef.current === document.querySelector('input'), 'The DOM ref must be attached before layout Effects');
          latest = { valueRef, nodeRef };
          effectOrder.push('layout');
        });
        useEffect(() => {
          assert(nodeRef.current === document.querySelector('input'), 'The DOM ref must be attached before Effects');
          effectOrder.push('effect');
        });
        return createElement('input', { ref: nodeRef });
      }
      let start = 3;
      function Parent() { return createElement(Probe, { start }); }
      // Exactly two component calls: mount and update, without Strict Mode's extra calls.
      await mount(Parent, { strict: false });
      const before = latest;
      const firstRef = before.valueRef;
      assert(before.valueRef.current === 3, 'The initial argument must initialize current');
      assert(before.nodeRef.current === document.querySelector('input'), 'Commit must attach the input');
      start = 8;
      // Keep the same root component type so this is an update, not a new mount.
      await act(async () => root.render(createElement(Parent)));
      const secondRef = latest.valueRef;
      assert(Object.is(firstRef, secondRef), 'A later render must return the same ref');
      assert(latest.valueRef.current === 3, 'A changed initial argument must not reset current');
      assert(effectOrder.join(',') === 'layout,effect,layout,effect', 'Each commit must run layout Effects before Effects');
      const identityOutput = `React ${version}\nObject.is(firstRef, secondRef) === ${Object.is(firstRef, secondRef)}`;
      assert(identityOutput === payload.identityExpected, `Ref identity transcript mismatch:\n${identityOutput}`);
      reports.push(identityOutput);
      await unmount();
      assert(before.nodeRef.current === null, 'Unmount must clear a DOM ref');
      reports.push('Ref lifecycle: identity, changed initial argument, attachment before Effects, and removal passed');
    }
  } finally {
    await unmount();
    window.setTimeout = nativeSetTimeout;
    window.clearTimeout = nativeClearTimeout;
  }
  return reports;
}

if (args.includes('--browser') || args.includes('--bundle-check')) {
  // Bundle in memory using the repository's bundler; do not emit build artifacts.
  const { rolldown } = await import('rolldown');
  const entry = `import * as React from 'react';
    import * as Client from 'react-dom/client';
    import * as JSX from 'react/jsx-runtime';
    import * as JSXDev from 'react/jsx-dev-runtime';
    const modules = { react: React, 'react-dom/client': Client, 'react/jsx-runtime': JSX, 'react/jsx-dev-runtime': JSXDev };
    const runChecks = ${runChecks.toString()};
    window.lessonChecks = runChecks(${JSON.stringify(payload)}, name => modules[name]);`;
  const bundle = await rolldown({
    input: 'lesson-checks', cwd: here,
    plugins: [{
      name: 'lesson-memory-entry',
      resolveId(id) { if (id === 'lesson-checks') return '\0lesson-checks'; },
      load(id) { if (id === '\0lesson-checks') return entry; },
      transform(code) { return code.replaceAll('process.env.NODE_ENV', JSON.stringify('development')); },
    }],
  });
  const { output } = await bundle.generate({ format: 'iife' });
  await bundle.close();
  if (args.includes('--bundle-check')) {
    const { JSDOM } = await import('jsdom');
    const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
    // React's browser act() needs MessageChannel to flush asynchronous work.
    const { MessageChannel } = await import('node:worker_threads');
    const channels = [];
    dom.window.MessageChannel = class extends MessageChannel {
      constructor() { super(); channels.push(this); }
    };
    try {
      dom.window.eval(output[0].code);
      console.log((await dom.window.lessonChecks).join('\n'));
      console.log('Browser bundle verified in JSDOM; this does not replace Chrome testing');
    } finally {
      for (const channel of channels) { channel.port1.close(); channel.port2.close(); }
      dom.window.close();
    }
  } else {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ channel: 'chrome', headless: true });
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setContent('<!doctype html><html lang="en"><title>useRef checks</title><body></body></html>');
      await page.addScriptTag({ content: output[0].code });
      const reports = await page.evaluate(() => window.lessonChecks);
      assert.deepEqual(errors, [], 'No uncaught browser errors');
      console.log(`Chrome ${browser.version()}; React ${require('react/package.json').version}`);
      console.log(reports.join('\n'));
    } finally { await browser.close(); }
  }
} else {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html lang="en"><title>useRef checks</title><body></body></html>', {
    url: 'http://localhost/', pretendToBeVisual: true,
  });
  for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'Node', 'Event']) {
    Object.defineProperty(globalThis, name, { value: name === 'window' ? dom.window : dom.window[name], configurable: true });
  }
  try {
    const reports = await runChecks(payload, require);
    console.log(`Node ${process.version}; React ${require('react/package.json').version}; JSDOM ${require('jsdom/package.json').version}`);
    console.log(reports.join('\n'));
  } finally { dom.window.close(); }
}
console.log(`Strict TypeScript: ${virtual.size} sources passed`);
