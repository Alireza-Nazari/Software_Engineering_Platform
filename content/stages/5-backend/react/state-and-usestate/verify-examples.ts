/**
 * Run from the repository root with its existing node_modules:
 *   node content/stages/5-backend/react/state-and-usestate/verify-examples.ts
 * Run type, output, initial HTML, and exercise checks without launching Chrome:
 *   node content/stages/5-backend/react/state-and-usestate/verify-examples.ts --no-browser
 * Print one browser transcript (requires installed Chrome):
 *   node content/stages/5-backend/react/state-and-usestate/verify-examples.ts --browser-example Snapshot.tsx
 * Check your own answer (the answer file contains only your implementation):
 *   node content/stages/5-backend/react/state-and-usestate/verify-examples.ts --exercise repair-double-increment --answer content/stages/5-backend/react/state-and-usestate/answer.ts
 *
 * Temporary browser files stay in the system temp directory and are removed after the run.
 * React is loaded from installed packages into an offline browser document.
 * The queue experiment tests ordering only; browser checks use the real React DOM.
 */
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'node:util';
import vm from 'node:vm';
import { parse } from 'yaml';
import { transform } from 'sucrase';
import ts from 'typescript';
import { chromium, expect } from '@playwright/test';
import { compile } from '@mdx-js/mdx';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const source = readFileSync(join(here, 'index.mdx'), 'utf8');
const body = source.replace(/^---\n[\s\S]*?\n---\n/, '');
const fences = Array.from(body.matchAll(/^```(\w+)[ \t]*([^\n]*)\n([\s\S]*?)^```[ \t]*$/gm), match => ({
  lang: match[1], meta: match[2], code: match[3].trimEnd(),
  title: /title="([^"]+)"/.exec(match[2])?.[1],
}));
const exercises = parse(readFileSync(join(here, 'exercises.yaml'), 'utf8')).exercises;
const questions = parse(readFileSync(join(here, 'quiz.yaml'), 'utf8')).questions;
const browserExample = process.argv.includes('--browser-example')
  ? process.argv[process.argv.indexOf('--browser-example') + 1] : undefined;
if (process.argv.includes('--browser-example')) {
  assert.ok(fences.some(fence => fence.lang === 'tsx' && fence.title === browserExample), 'Unknown browser example');
}
const reports: string[] = [];
const report = (message: string): void => {
  if (!browserExample) {
    reports.push(message);
    console.log(message);
  }
};
assert.ok(!(browserExample && process.argv.includes('--no-browser')), 'Choose one verification mode');

// Deliberately invalid: the browser must report a changed Hook order on the click.
const conditionalHookSource = `import { useState } from "react";

export default function App() {
  const [extra, setExtra] = useState(false);
  if (extra) useState(0); // Deliberate bug: a conditional Hook.
  return <button onClick={() => setExtra(true)}>Add Hook</button>;
}`;

function checkShellTranscripts(output: string): void {
  for (let i = 0; i < fences.length; i++) {
    if (fences[i].lang !== 'bash' || fences[i + 1]?.lang !== 'output') continue;
    assert.equal(fences[i].title, 'Verify without a browser', 'Add a runner for this shell transcript');
    assert.equal(fences[i].code, 'node content/stages/5-backend/react/state-and-usestate/verify-examples.ts --no-browser');
    assert.equal(output, fences[i + 1].code, `${fences[i].title}: command output differs`);
  }
}

function runTS(code: string): string {
  const lines: string[] = [];
  const js = transform(code, { transforms: ['typescript'], filePath: 'example.ts' }).code;
  vm.runInNewContext(`"use strict";\n${js}`, {
    console: { log: (...values: unknown[]) => lines.push(values.map(String).join(' ')) },
  }, { timeout: 2000 });
  return lines.join('\n');
}

function compileTSX(code: string): string {
  return transform(code, {
    transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'automatic',
    production: true, filePath: 'App.tsx',
  }).code;
}

// Execute each component with real React in Node. This checks initial HTML only;
// event handlers and updates still require the browser scenarios below.
function initialHTML(code: string): string {
  const exports: { default?: ComponentType } = {};
  vm.runInNewContext(compileTSX(code), { require, exports }, { timeout: 2000 });
  assert.ok(exports.default, 'Expected a default component export');
  return renderToStaticMarkup(createElement(exports.default));
}

const initialMarkup: Record<string, string> = {
  'SeatCounter.tsx': '<button>Seats: 1</button>',
  'Snapshot.tsx': '<button>Seats: 1</button>',
  'Batching.tsx': '<section><p>Seats: 1</p><button>Replace twice</button><button>Increment twice</button><button>Reset</button></section>',
  'OrderSnapshot.tsx': '<button>Seats: 1</button>',
  'TicketPicker.tsx': '<section><p>Quantity: 1</p><p>Total cents: 1250</p><button>Add seat</button><button>Remove seat</button><button>Reset</button></section>',
};

function typecheck(code: string, filename: string): void {
  const virtualPath = join(here, filename);
  const options: ts.CompilerOptions = {
    strict: true, noEmit: true, skipLibCheck: true,
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext, jsx: ts.JsxEmit.ReactJSX,
    types: ['react'],
  };
  const host = ts.createCompilerHost(options);
  const original = host.getSourceFile.bind(host);
  host.getSourceFile = (path, languageVersion, onError, shouldCreate) => path === virtualPath
    ? ts.createSourceFile(path, code, languageVersion, true)
    : original(path, languageVersion, onError, shouldCreate);
  const program = ts.createProgram([virtualPath], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(diagnostics.length, 0, ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCurrentDirectory: () => here, getCanonicalFileName: path => path, getNewLine: () => '\n',
  }));
}

const exerciseId = process.argv[process.argv.indexOf('--exercise') + 1];
if (process.argv.includes('--exercise')) {
  const exercise = exercises.find((entry: { id: string }) => entry.id === exerciseId);
  assert.ok(exercise?.tests, `No tested exercise named ${exerciseId}`);
  assert.ok(process.argv.includes('--answer'), 'Supply --answer path/to/answer.ts');
  const answer = readFileSync(resolve(process.argv[process.argv.indexOf('--answer') + 1]), 'utf8');
  typecheck(`${answer}\n${exercise.tests}`, 'answer-check.ts');
  runTS(`${answer}\n${exercise.tests}`);
  console.log(`${exerciseId}: answer passes`);
  process.exit(0);
}

await compile(body, { jsx: true });
report('MDX: compiles');
assert.ok(fences.some(fence => fence.lang === 'tsx' && !fence.title && fence.code === conditionalHookSource),
  'The conditional-Hook excerpt must match the browser probe');
typecheck(conditionalHookSource, 'conditional-hook.tsx');

for (let i = 0; i < fences.length; i++) {
  const fence = fences[i];
  if (fence.lang !== 'ts' && fence.lang !== 'tsx') continue;
  if (!fence.title) continue; // Untitled fences are excerpts used in explanations and steppers.
  typecheck(fence.code, fence.title ?? `example-${i}.${fence.lang}`);
  if (fence.lang === 'ts') {
    assert.equal(fences[i + 1]?.lang, 'output');
    assert.equal(runTS(fence.code), fences[i + 1].code, fence.title);
    report(`${fence.title}: output matches`);
  } else {
    assert.equal(initialHTML(fence.code), initialMarkup[fence.title], fence.title);
    report(`${fence.title}: initial HTML matches`);
  }
}

for (const exercise of exercises) {
  if (!exercise.tests) continue;
  typecheck(`${exercise.solution}\n${exercise.tests}`, `${exercise.id}.ts`);
  runTS(`${exercise.solution}\n${exercise.tests}`);
  // A syntax error is not an acceptable way for a starter to fail its behavior tests.
  typecheck(`${exercise.starter}\n${exercise.tests}`, `${exercise.id}-starter.ts`);
  assert.throws(() => runTS(`${exercise.starter}\n${exercise.tests}`), /Check failed:/);
  report(`${exercise.id}: solution passes; starter fails`);
}

for (const question of questions) {
  if (question.type !== 'output') continue;
  typecheck(question.code, `${question.id}.ts`);
  assert.equal(runTS(question.code), question.options.find((option: { correct?: boolean }) => option.correct).text);
  report(`${question.id}: quiz output matches`);
}

if (process.argv.includes('--no-browser')) {
  report('All non-browser checks pass; browser checks were not run.');
  checkShellTranscripts(reports.join('\n'));
  process.exit(0);
}
if (!browserExample) checkShellTranscripts([...reports, 'All non-browser checks pass; browser checks were not run.'].join('\n'));

// Bundle the installed CommonJS modules in memory, without a development server.
const modules: string[] = [];
const moduleIds = new Map<string, number>();
function addModule(path: string): number {
  const previous = moduleIds.get(path);
  if (previous !== undefined) return previous;
  const id = modules.length;
  moduleIds.set(path, id);
  modules.push('');
  const localRequire = createRequire(path);
  const code = readFileSync(path, 'utf8').replace(/\brequire\((['"])([^'"]+)\1\)/g, (_match, _quote, name) => {
    return `load(${addModule(localRequire.resolve(name))})`;
  });
  modules[id] = `function(module, exports, load) {\n${code}\n}`;
  return id;
}
const reactId = addModule(require.resolve('react'));
const domId = addModule(require.resolve('react-dom'));
const clientId = addModule(require.resolve('react-dom/client'));
const jsxId = addModule(require.resolve('react/jsx-runtime'));
const bundle = `(() => {
  const process = {env: {NODE_ENV: 'development'}};
  const modules = [${modules.join(',\n')}];
  const cache = {};
  function load(id) {
    if (!cache[id]) { const module = {exports: {}}; cache[id] = module; modules[id](module, module.exports, load); }
    return cache[id].exports;
  }
  window.lessonModules = {
    react: load(${reactId}), 'react-dom': load(${domId}),
    'react-dom/client': load(${clientId}), 'react/jsx-runtime': load(${jsxId})
  };
})();`;

const scratch = mkdtempSync(join(tmpdir(), 'state-usestate-browser-'));
const originalTmp = process.env.TMPDIR;
process.env.TMPDIR = scratch;
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  const logs: string[] = [];
  const errors: string[] = [];
  const pendingConsoleErrors: Promise<void>[] = [];
  const pageErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'log') logs.push(message.text());
    // React uses console.error(formatString, ...values). Reconstruct the text
    // a console displays instead of relying on Playwright's argument previews.
    if (message.type() === 'error') pendingConsoleErrors.push(
      Promise.all(message.args().map(argument => argument.jsonValue()))
        .then(values => { errors.push(format(...values)); }),
    );
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>State examples</title></head><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle });

  async function mount(code: string, strict: boolean, copies = 1): Promise<void> {
    logs.length = 0;
    const compiled = compileTSX(code);
    await page.addScriptTag({ content: `(() => {
      const require = name => window.lessonModules[name];
      const exports = {};
      ${compiled}
      const React = require('react');
      const {flushSync} = require('react-dom');
      const {createRoot} = require('react-dom/client');
      if (window.lessonRoot) flushSync(() => window.lessonRoot.unmount());
      window.lessonRoot = createRoot(document.getElementById('root'));
      const children = Array.from({length: ${copies}}, (_, key) => React.createElement(exports.default, {key}));
      const element = React.createElement(${strict ? 'React.StrictMode' : 'React.Fragment'}, null, ...children);
      flushSync(() => window.lessonRoot.render(element));
    })();` });
  }

  async function clickButton(label: string): Promise<void> {
    await page.getByRole('button', { name: label, exact: true }).click();
  }

  async function textAfterClick(label: string, expected: string): Promise<string> {
    await clickButton(label);
    await expect(page.getByRole('button')).toHaveText(expected);
    return (await page.getByRole('button').innerText()).trim();
  }

  for (const strict of browserExample ? [false] : [false, true]) {
    for (let i = 0; i < fences.length; i++) {
      const fence = fences[i];
      if (fence.lang !== 'tsx' || !fence.title) continue;
      if (browserExample && fence.title !== browserExample) continue;
      await mount(fence.code, strict);
      const transcript: string[] = [];
      switch (fence.title) {
        case 'SeatCounter.tsx':
          await expect(page.getByRole('button')).toHaveText('Seats: 1');
          transcript.push(`Initial button: ${await page.getByRole('button').innerText()}`);
          transcript.push(`After one click: ${await textAfterClick('Seats: 1', 'Seats: 2')}`);
          transcript.push(`After two clicks: ${await textAfterClick('Seats: 2', 'Seats: 3')}`);
          break;
        case 'Snapshot.tsx':
        case 'OrderSnapshot.tsx': {
          const text = await textAfterClick('Seats: 1', 'Seats: 2');
          assert.deepEqual(logs, fence.title === 'Snapshot.tsx'
            ? ['handler snapshot: 1'] : ['old and next: 1 2', 'same object: false']);
          transcript.push(...logs, `After one click: ${text}`);
          break;
        }
        case 'Batching.tsx':
          for (const [label, expected] of [['Replace twice', 'Seats: 2'], ['Reset', 'Seats: 1'], ['Increment twice', 'Seats: 3']]) {
            await clickButton(label);
            await expect(page.locator('p')).toHaveText(expected);
            transcript.push(`After ${label}: ${await page.locator('p').innerText()}`);
          }
          break;
        case 'TicketPicker.tsx':
          for (const [label, quantity, total] of [['Initial', '1', '1250'], ['Add seat', '2', '2500'], ['Remove seat', '1', '1250'], ['Remove seat again', '1', '1250']]) {
            if (label !== 'Initial') await clickButton(label.replace(' again', ''));
            await expect(page.locator('p')).toHaveText([`Quantity: ${quantity}`, `Total cents: ${total}`]);
            transcript.push(`${label === 'Initial' ? label : `After ${label}`}: ${(await page.locator('p').allTextContents()).join('; ')}`);
          }
          await clickButton('Add seat');
          await clickButton('Reset');
          await expect(page.locator('p')).toHaveText(['Quantity: 1', 'Total cents: 1250']);
          transcript.push(`After Reset: ${(await page.locator('p').allTextContents()).join('; ')}`);
          break;
        default:
          throw new Error(`No browser scenario for ${fence.title}`);
      }
      assert.ok(['text', 'output'].includes(fences[i + 1]?.lang), `Missing transcript for ${fence.title}`);
      assert.equal(transcript.join('\n'), fences[i + 1].code, `${fence.title}, strict=${strict}`);
      assert.ok(body.includes(`node content/stages/5-backend/react/state-and-usestate/verify-examples.ts --browser-example ${fence.title}`),
        `Missing repo-root command for ${fence.title}`);
      if (browserExample) console.log(transcript.join('\n'));
      else report(`${fence.title}: behavior passes${strict ? ' in Strict Mode' : ''}`);
    }
  }
  const counter = fences.find(fence => fence.title === 'SeatCounter.tsx')!;
  await mount(counter.code, false, 2);
  await page.getByRole('button').first().click();
  await expect(page.getByRole('button')).toHaveText(['Seats: 2', 'Seats: 1']);
  await mount(counter.code, false);
  await expect(page.getByRole('button')).toHaveText('Seats: 1');
  await Promise.all(pendingConsoleErrors);
  assert.equal(errors.length, 0, `Browser errors: ${errors.join('\n')}`);
  assert.equal(pageErrors.length, 0, `Browser exceptions: ${pageErrors.join('\n')}`);
  report('Component independence and remount reset: pass');

  await mount(conditionalHookSource, false);
  await clickButton('Add Hook');
  await expect.poll(() => errors.length).toBeGreaterThan(0);
  await Promise.all(pendingConsoleErrors);
  const warning = errors.find(message => message.startsWith('React has detected a change in the order of Hooks called by App.'));
  assert.ok(warning, `Expected a Hook-order warning, got: ${errors.join('\n')}`);
  const normalizeWarning = (message: string): string => message.replace(/\r\n/g, '\n')
    .split('\n').filter(line => !/^\s+at\s/.test(line)).map(line => line.trimEnd()).join('\n').trim();
  const warningTitle = `React ${require('react/package.json').version} development warning`;
  const warningFence = fences.find(fence => fence.lang === 'text' && fence.title === warningTitle);
  assert.ok(warningFence, `Missing ${warningTitle}`);
  assert.equal(normalizeWarning(warning), warningFence.code, warningTitle);
  assert.ok(errors.every(message => message === warning || message.includes('Rendered more hooks than during the previous render.')),
    `Unexpected conditional-Hook console errors: ${errors.join('\n')}`);
  await expect.poll(() => pageErrors.length).toBeGreaterThan(0);
  assert.ok(pageErrors.every(message => message.includes('Rendered more hooks than during the previous render.')),
    `Unexpected conditional-Hook exceptions: ${pageErrors.join('\n')}`);
  report('Conditional Hook: development warning matches');
  report('All lesson checks pass.');
} finally {
  await browser?.close();
  if (originalTmp === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = originalTmp;
  rmSync(scratch, { recursive: true, force: true });
}
