/// <reference lib="webworker" />
/**
 * TypeScript / JavaScript runner worker: Sucrase strips the types (no type checking, like
 * `node --experimental-strip-types`), the result runs as an async function so top-level await
 * works, and console output streams back. The run ends when the code has finished and no
 * timers are pending. A fresh worker is used for every run, so globals never leak between
 * runs. Owner: runners.
 */
import { transform } from 'sucrase';
import { formatLogArgs } from '../lib/runners/inspect';
import type { TsRunMessage, TsToMain } from '../lib/runners/protocol';
import type { OutputChunk } from '../lib/runners/types';

declare const self: DedicatedWorkerGlobalScope;
const post = (m: TsToMain) => self.postMessage(m);

let id = 0;
const out = (stream: OutputChunk['stream'], text: string) => post({ type: 'output', id, chunk: { stream, text: `${text}\n` } });

const counts = new Map<string, number>();
const timers = new Map<string, number>();
let groupIndent = '';
const line = (args: unknown[]) => groupIndent + formatLogArgs(args).replace(/\n/g, `\n${groupIndent}`);
const sandboxConsole = {
  log: (...a: unknown[]) => out('stdout', line(a)),
  info: (...a: unknown[]) => out('stdout', line(a)),
  debug: (...a: unknown[]) => out('stdout', line(a)),
  warn: (...a: unknown[]) => out('stderr', line(a)),
  error: (...a: unknown[]) => out('stderr', line(a)),
  table: (data: unknown) => out('stdout', line([data])),
  dir: (v: unknown) => out('stdout', line([v])),
  assert: (cond: unknown, ...a: unknown[]) => {
    if (!cond) out('stderr', `Assertion failed${a.length ? `: ${formatLogArgs(a)}` : ''}`);
  },
  count: (label = 'default') => {
    counts.set(label, (counts.get(label) ?? 0) + 1);
    out('stdout', `${groupIndent}${label}: ${counts.get(label)}`);
  },
  time: (label = 'default') => void timers.set(label, performance.now()),
  timeEnd: (label = 'default') => {
    const t = timers.get(label);
    if (t !== undefined) out('stdout', `${groupIndent}${label}: ${(performance.now() - t).toFixed(3)}ms`);
    timers.delete(label);
  },
  group: (...a: unknown[]) => {
    if (a.length) out('stdout', line(a));
    groupIndent += '  ';
  },
  groupEnd: () => void (groupIndent = groupIndent.slice(2)),
};

// Track pending timers so the run ends only when asynchronous work is finished.
let pending = 0;
let finished = false;
let mainDone = false;
let t0 = 0;
const realSetTimeout = self.setTimeout.bind(self);
const realClearTimeout = self.clearTimeout.bind(self);
const realSetInterval = self.setInterval.bind(self);
const realClearInterval = self.clearInterval.bind(self);
const live = new Set<number>();

function maybeFinish(ok: boolean) {
  if (finished || !mainDone || pending > 0) return;
  finished = true;
  post({ type: 'done', id, ok, durationMs: performance.now() - t0 });
}
let failed = false;
function report(err: unknown) {
  failed = true;
  const e = err as Error;
  out('stderr', e && typeof e === 'object' && 'name' in e ? `Uncaught ${e.name}: ${e.message}` : `Uncaught ${formatLogArgs([err])}`);
}

const sandboxTimers = {
  setTimeout: (fn: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
    pending++;
    const h = realSetTimeout(() => {
      live.delete(h);
      pending--;
      try {
        fn(...args);
      } catch (err) {
        report(err);
      }
      maybeFinish(!failed);
    }, ms);
    live.add(h);
    return h;
  },
  clearTimeout: (h: number) => {
    if (live.delete(h)) {
      pending--;
      realClearTimeout(h);
      maybeFinish(!failed);
    }
  },
  setInterval: (fn: (...a: unknown[]) => void, ms?: number, ...args: unknown[]) => {
    pending++;
    const h = realSetInterval(() => {
      try {
        fn(...args);
      } catch (err) {
        report(err);
      }
    }, ms);
    live.add(h);
    return h;
  },
  clearInterval: (h: number) => {
    if (live.delete(h)) {
      pending--;
      realClearInterval(h);
      maybeFinish(!failed);
    }
  },
};

self.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  report(e.reason);
  maybeFinish(false);
});

self.onmessage = async (e: MessageEvent<TsRunMessage>) => {
  const msg = e.data;
  if (msg.type !== 'run') return;
  id = msg.id;
  t0 = performance.now();
  let js: string;
  try {
    js = transform(msg.code, { transforms: ['typescript', 'imports'], production: true }).code;
  } catch (err) {
    out('stderr', `SyntaxError: ${(err as Error).message}`);
    mainDone = true;
    maybeFinish(false);
    return;
  }
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (...args: string[]) => (...a: unknown[]) => Promise<unknown>;
  const require = (name: string) => {
    throw new Error(`Cannot import "${name}": modules are not available in the browser TypeScript runner. Keep everything in one file.`);
  };
  try {
    const fn = new AsyncFunction('console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'require', 'exports', 'module', `"use strict";\n${js}`);
    const module = { exports: {} };
    await fn(sandboxConsole, sandboxTimers.setTimeout, sandboxTimers.clearTimeout, sandboxTimers.setInterval, sandboxTimers.clearInterval, require, module.exports, module);
  } catch (err) {
    report(err);
  }
  mainDone = true;
  maybeFinish(!failed);
};
