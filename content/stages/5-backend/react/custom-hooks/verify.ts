// @ts-nocheck -- This cross-environment driver evaluates student modules dynamically.
// Published examples, starters, solutions, and --file attempts receive strict checking below.
// Run from the repository root; setup and commands are documented in index.mdx.
// Only React's real renderer runs hooks. The controlled clock replaces timer scheduling,
// not React, and the same checks can run in jsdom or Chrome.
// jsdom lives in CUSTOM_HOOKS_VERIFY_DIR (default: os.tmpdir()/custom-hooks-verify).
// Browser profiles and Vite caches use an isolated os.tmpdir() directory, removed on exit.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { transform } from 'sucrase';
import YAML from 'yaml';
import ts from 'typescript';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const mdx = readFileSync(join(here, 'index.mdx'), 'utf8');
const exercises = YAML.parse(readFileSync(join(here, 'exercises.yaml'), 'utf8')).exercises;
const selectedId = option('--exercise');
const attemptFile = option('--file');
if (selectedId && !attemptFile) throw new Error('--exercise requires --file');
if (attemptFile && !selectedId) throw new Error('--file requires --exercise');
if (selectedId && !exercises.some((e) => e.id === selectedId && e.tests)) {
  throw new Error(`Unknown coding exercise: ${selectedId}`);
}
const labs = [...mdx.matchAll(/^```tsx title="([^"]+)"\n([\s\S]*?)\n```\n\n```output\n([\s\S]*?)\n```/gm)]
  .map((match) => ({ name: match[1].split('/')[0], code: match[2], expected: match[3] }));
const expectedLabs = ['toggle', 'counter', 'delayed', 'help', 'debug'];
if (labs.length !== expectedLabs.length || labs.some((lab, i) => lab.name !== expectedLabs[i])) {
  throw new Error('Expected four laboratory modules plus the debugging module, each with a transcript');
}

// Type-check the published modules in memory: no emitted files or shared build caches.
const virtual = new Map(labs.map((lab) => [join(here, `__check_${lab.name}.tsx`), lab.code]));
for (const exercise of exercises.filter((e) => e.solution)) {
  virtual.set(join(here, `__check_${exercise.id}.ts`), exercise.solution);
  virtual.set(join(here, `__check_${exercise.id}_starter.ts`), exercise.starter);
}
if (selectedId) virtual.set(join(here, '__check_attempt.ts'), readFileSync(resolve(attemptFile), 'utf8'));
const compilerOptions = {
  noEmit: true, strict: true, skipLibCheck: true,
  jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  types: ['react', 'react-dom'],
};
const host = ts.createCompilerHost(compilerOptions);
const originalRead = host.readFile;
const originalExists = host.fileExists;
host.readFile = (path) => virtual.get(path) ?? originalRead(path);
host.fileExists = (path) => virtual.has(path) || originalExists(path);
host.getSourceFile = (path, languageVersion) => {
  const text = host.readFile(path);
  return text === undefined ? undefined : ts.createSourceFile(path, text, languageVersion, true);
};
const diagnostics = ts.getPreEmitDiagnostics(ts.createProgram([...virtual.keys()], compilerOptions, host));
if (diagnostics.length) {
  throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
    getCanonicalFileName: (path) => path, getCurrentDirectory: () => process.cwd(), getNewLine: () => '\n',
  }));
}
console.log(`TypeScript: ${virtual.size} modules passed strict checking`);

function compile(source) {
  return transform(source, {
    transforms: ['typescript', 'jsx', 'imports'], jsxRuntime: 'classic', production: true,
  }).code;
}
const data = {
  labs: args.includes('--exercises') || selectedId ? [] : labs.map((lab) => ({ ...lab, code: compile(lab.code) })),
  exercises: args.includes('--labs') ? [] : exercises.filter((e) => e.tests && (!selectedId || e.id === selectedId)).map((e) => ({
    id: e.id,
    attempt: Boolean(selectedId),
    solution: compile(`${selectedId ? readFileSync(resolve(attemptFile), 'utf8') : e.solution}\n${e.tests}`),
    starter: compile(`${e.starter}\n${e.tests}`),
  })),
};

// This function is self-contained so Chrome and Node execute exactly the same checks.
async function runChecks(React, ReactDOM, data) {
  const { act, createElement, StrictMode } = React;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const logs = [];
  const roots = new Set();
  const timers = new Map();
  const keyListeners = new Set();
  let now = 0;
  let nextId = 1;
  const savedTimeout = window.setTimeout;
  const savedClear = window.clearTimeout;
  const savedAdd = window.addEventListener;
  const savedRemove = window.removeEventListener;
  window.setTimeout = (callback, delay = 0) => {
    const id = nextId++;
    timers.set(id, { due: now + Math.max(0, delay), callback });
    return id;
  };
  window.clearTimeout = (id) => timers.delete(id);
  window.addEventListener = function (name, callback, options) {
    if (name === 'keydown') keyListeners.add(callback);
    return savedAdd.call(this, name, callback, options);
  };
  window.removeEventListener = function (name, callback, options) {
    if (name === 'keydown') keyListeners.delete(callback);
    return savedRemove.call(this, name, callback, options);
  };
  function equal(actual, expected) {
    if (!Object.is(actual, expected)) {
      throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    }
  }
  const clock = {
    pending: () => timers.size,
    advance: async (ms) => {
      const end = now + ms;
      let iterations = 0;
      while (true) {
        const due = [...timers].filter(([, timer]) => timer.due <= end)
          .sort((a, b) => a[1].due - b[1].due || a[0] - b[0]);
        if (!due.length) break;
        if (++iterations > 1000) throw new Error('Timer loop exceeded 1000 callbacks');
        const [id, timer] = due[0];
        now = timer.due;
        timers.delete(id);
        await act(async () => timer.callback());
      }
      now = end;
    },
  };
  async function mount(Component) {
    const container = document.createElement('div');
    document.body.append(container);
    const root = ReactDOM.createRoot(container);
    let mounted = true;
    const handle = {
      container,
      render: async () => act(async () => root.render(createElement(StrictMode, null, createElement(Component)))),
      unmount: async () => {
        if (!mounted) return;
        await act(async () => root.unmount());
        mounted = false;
        roots.delete(handle);
        container.remove();
      },
    };
    roots.add(handle);
    await handle.render();
    return handle;
  }
  async function mountHook(callback) {
    let current;
    let useCurrent = callback;
    function Probe() {
      current = useCurrent();
      return null;
    }
    const handle = await mount(Probe);
    return {
      get current() { return current; },
      rerender: async (next) => {
        useCurrent = next;
        await handle.render();
      },
      unmount: handle.unmount,
    };
  }
  function load(code) {
    const module = { exports: {} };
    const require = (name) => {
      if (name === 'react') return React;
      throw new Error(`Unexpected lesson import: ${name}`);
    };
    new Function('require', 'module', 'exports', 'React', 'act', 'mountHook', 'clock', 'equal', code)(
      require, module, module.exports, React, act, mountHook, clock, equal,
    );
    return module.exports;
  }
  async function clean() {
    for (const root of [...roots]) await root.unmount();
    for (const listener of keyListeners) savedRemove.call(window, 'keydown', listener);
    keyListeners.clear();
    timers.clear();
    now = 0;
  }
  async function click(container, label) {
    const button = [...container.querySelectorAll('button')].find((button) => button.textContent === label);
    if (!button) throw new Error(`Missing button ${label}`);
    await act(async () => button.click());
  }
  async function pressEscape() {
    await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })));
  }
  try {
    for (const lab of data.labs) {
      const exports = load(lab.code);
      const handle = await mount(exports.default);
      const { container } = handle;
      const transcript = [];
      const output = () => container.querySelector('output').textContent;
      if (lab.name === 'toggle') {
        const labels = () => [...container.querySelectorAll('button')].map((button) => button.textContent).join('; ');
        transcript.push(labels());
        await click(container, 'left=false');
        transcript.push(labels());
        await click(container, 'right=false');
        transcript.push(labels());
      } else if (lab.name === 'counter') {
        transcript.push(`initial=${output()}`);
        await click(container, 'Add twice');
        transcript.push(`after two increments=${output()}`);
        await click(container, 'Use step 5');
        transcript.push(`after changing step=${output()}`);
        await click(container, 'Add twice');
        transcript.push(`after two more increments=${output()}`);
        await click(container, 'Reset');
        transcript.push(`after reset=${output()}`);
        await handle.unmount();
        // Verify the code-reading exercise against the real hook, including two calls.
        const hook = await mountHook(() => ({ left: exports.useCounter(10, 2), right: exports.useCounter(10, 2) }));
        await act(() => { hook.current.left.increment(); hook.current.left.increment(); });
        equal(hook.current.left.count, 14);
        equal(hook.current.right.count, 10);
        await hook.rerender(() => ({ left: exports.useCounter(100, 5), right: exports.useCounter(100, 5) }));
        equal(hook.current.left.count, 14);
        equal(hook.current.right.count, 10);
        await act(() => hook.current.right.increment());
        equal(hook.current.right.count, 15);
        await act(() => hook.current.left.reset());
        equal(hook.current.left.count, 100);
        equal(hook.current.right.count, 15);
      } else if (lab.name === 'delayed' || lab.name === 'debug') {
        await click(container, 'Type r');
        transcript.push(`after r: draft=${container.querySelector('[data-draft]').textContent}; preview=${JSON.stringify(output())}`);
        await click(container, 'Type react');
        transcript.push(`after react: draft=${container.querySelector('[data-draft]').textContent}; preview=${JSON.stringify(output())}`);
        await clock.advance(299);
        transcript.push(`after 299 ms: preview=${JSON.stringify(output())}`);
        await clock.advance(1);
        transcript.push(`after 300 ms: preview=${JSON.stringify(output())}`);
        if (lab.name === 'debug') {
          // Empty dependencies leave the preview stale; missing cleanup also leaks timers.
          equal(output(), '');
          await handle.unmount();
          const hook = await mountHook(() => exports.useDelayedValue('start', 300));
          equal(clock.pending(), 2); // Root Strict Mode replays setup without cleanup.
          await hook.unmount();
          equal(clock.pending(), 2);
        }
      } else if (lab.name === 'help') {
        transcript.push(`initial=${output()}`);
        await click(container, 'Show help');
        equal(keyListeners.size, 1);
        transcript.push(`after Show help=${output()}`);
        await pressEscape();
        transcript.push(`after Escape=${output()}`);
        equal(keyListeners.size, 0);
        await click(container, 'Show help');
        await handle.unmount();
        transcript.push(`after unmount: keydown listeners=${keyListeners.size}`);
        // A changed callback must replace the listener, rather than retain a stale closure.
        let first = 0;
        let second = 0;
        const hook = await mountHook(() => exports.useEscapeToClose(true, () => { first++; }));
        await pressEscape();
        await hook.rerender(() => exports.useEscapeToClose(true, () => { second++; }));
        await pressEscape();
        equal(first, 1);
        equal(second, 1);
        equal(keyListeners.size, 1);
        await hook.unmount();
        equal(keyListeners.size, 0);
        // Disabled hooks must ignore keys; only Escape should close an enabled panel.
        let closed = 0;
        const close = () => { closed++; };
        const disabled = await mountHook(() => exports.useEscapeToClose(false, close));
        await pressEscape();
        equal(closed, 0);
        equal(keyListeners.size, 0);
        await disabled.rerender(() => exports.useEscapeToClose(true, close));
        await act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter' })));
        equal(closed, 0);
        await pressEscape();
        equal(closed, 1);
        await disabled.rerender(() => exports.useEscapeToClose(false, close));
        equal(keyListeners.size, 0);
      } else throw new Error(`Unknown lab: ${lab.name}`);
      equal(transcript.join('\n'), lab.expected);
      logs.push(`${lab.name}: transcript matched\n${transcript.join('\n')}`);
      await clean();
    }
    for (const exercise of data.exercises) {
      const variants = exercise.attempt ? ['solution'] : ['solution', 'starter'];
      for (const variant of variants) {
        const exports = load(exercise[variant]);
        const tests = Object.entries(exports).filter(([name]) => name.startsWith('test_'));
        if (!tests.length) throw new Error(`No tests for ${exercise.id}`);
        const failures = [];
        for (const [name, test] of tests) {
          try { await test(); }
          catch (error) { failures.push(`${name}: ${error.message}`); }
          finally { await clean(); }
        }
        if (variant === 'solution' && failures.length) throw new Error(`${exercise.id}:\n${failures.join('\n')}`);
        if (variant === 'starter' && !failures.length) throw new Error(`${exercise.id}: starter unexpectedly passed`);
        logs.push(`${exercise.id} ${exercise.attempt ? 'attempt' : variant}: ${tests.length - failures.length}/${tests.length} tests passed`);
        if (variant === 'starter') logs.push(...failures.map((failure) => `  expected failure: ${failure}`));
      }
    }
    return logs;
  } finally {
    await clean();
    window.setTimeout = savedTimeout;
    window.clearTimeout = savedClear;
    window.addEventListener = savedAdd;
    window.removeEventListener = savedRemove;
  }
}

if (args.includes('--browser')) {
  const { chromium } = await import('@playwright/test');
  const scratch = mkdtempSync(join(tmpdir(), 'custom-hooks-browser-'));
  const profile = join(scratch, '.browser-check');
  let browser;
  try {
    // Bundle in memory; browser and build scratch files stay outside the repository.
    const { build } = await import('vite');
    const source = `import * as React from 'react';\nimport * as ReactDOM from 'react-dom/client';\n(${runChecks.toString()})(React, ReactDOM, ${JSON.stringify(data)}).then(logs => { window.__checks = { logs }; }).catch(error => { window.__checks = { error: error.stack }; });`;
    const entry = join(here, '__virtual_browser_check.ts');
    const result = await build({
      configFile: false, root: here, publicDir: false, logLevel: 'silent',
      cacheDir: join(scratch, '.vite-cache'),
      define: { 'process.env.NODE_ENV': JSON.stringify('development') },
      plugins: [{ name: 'lesson-checks', resolveId: (id) => id === entry ? entry : undefined, load: (id) => id === entry ? source : undefined }],
      build: { write: false, minify: false, lib: { entry, formats: ['iife'], name: 'LessonChecks' } },
    });
    const bundle = (Array.isArray(result) ? result[0] : result).output.find((item) => item.type === 'chunk');
    console.log('Browser test bundle compiled in memory');
    browser = await chromium.launchPersistentContext(profile, { channel: 'chrome', headless: true });
    const page = await browser.newPage();
    await page.setContent('<!doctype html><html lang="en"><head><title>Hook checks</title></head><body></body></html>');
    await page.addScriptTag({ content: bundle.code });
    await page.waitForFunction(() => Boolean(window.__checks));
    const outcome = await page.evaluate(() => window.__checks);
    if (outcome.error) throw new Error(outcome.error);
    console.log(outcome.logs.join('\n'));
    console.log('Chrome: all requested checks passed');
  } finally {
    try {
      if (browser) await browser.close();
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  }
} else {
  const require = createRequire(import.meta.url);
  const verificationDir = process.env.CUSTOM_HOOKS_VERIFY_DIR || join(tmpdir(), 'custom-hooks-verify');
  const { JSDOM } = require(join(resolve(verificationDir), 'node_modules/jsdom'));
  const dom = new JSDOM('<!doctype html><html lang="en"><body></body></html>', { url: 'http://localhost/' });
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;
  const React = await import('react');
  const ReactDOM = await import('react-dom/client');
  try {
    console.log((await runChecks(React, ReactDOM, data)).join('\n'));
    console.log('React DOM with jsdom: all requested checks passed');
  } finally {
    dom.window.close();
  }
}
