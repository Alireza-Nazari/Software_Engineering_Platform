/**
 * Browser client for tracing: one shared worker per page (all visualizers on a page reuse it).
 *   - The first call loads Pyodide in the worker (generous timeout: a cold download).
 *   - Each trace has a hard timeout; on expiry the worker is terminated (an endless loop that
 *     escaped the step limit cannot hang the page) and the next call starts a fresh one.
 *   - If module workers are unavailable, falls back to the shared main-thread loader
 *     (src/lib/runtimes/pyodide.ts, owned by runners).
 * Owner: pyviz.
 */
import type { RawTrace, TraceOptions } from '../../lib/pyviz/types';

const LOAD_TIMEOUT = 180_000;
const TRACE_TIMEOUT = 15_000;

type Reply = { id: number; ok: true; trace?: RawTrace } | { id: number; ok: false; error: string };

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (r: Reply) => void; reject: (e: Error) => void }>();
let useFallback = false;

export class TraceTimeout extends Error {
  constructor() {
    super('The program ran for too long and was stopped. Look for a loop that never ends, or trace a smaller input.');
  }
}

function reset(reason: Error) {
  worker?.terminate();
  worker = null;
  ready = null;
  for (const p of pending.values()) p.reject(reason);
  pending.clear();
}

function send(msg: Record<string, unknown>, timeout: number): Promise<Reply> {
  const w = worker!;
  const id = ++seq;
  return new Promise<Reply>((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id);
      const err = msg.type === 'trace' ? new TraceTimeout() : new Error('Python took too long to load. Check the connection or reload the page.');
      reset(err);
      reject(err);
    }, timeout);
    pending.set(id, {
      resolve: (r) => (clearTimeout(timer), resolve(r)),
      reject: (e) => (clearTimeout(timer), reject(e)),
    });
    w.postMessage({ ...msg, id });
  });
}

function start(runtimeBase: string): Promise<void> {
  if (ready) return ready;
  const indexURL = new URL(`${runtimeBase}pyodide/`, location.href).href;
  worker = new Worker(new URL('./pyviz.worker.ts', import.meta.url), { type: 'module', name: 'pyviz' });
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const p = pending.get(e.data.id);
    if (!p) return;
    pending.delete(e.data.id);
    p.resolve(e.data);
  };
  worker.onerror = (e) => {
    e.preventDefault();
    reset(new Error(e.message || 'The Python worker failed to start.'));
  };
  ready = send({ type: 'init', indexURL }, LOAD_TIMEOUT).then((r) => {
    if (!r.ok) throw new Error(r.error);
  });
  ready.catch(() => (ready = null));
  return ready;
}

async function traceOnMainThread(code: string, opts: TraceOptions, runtimeBase: string): Promise<RawTrace> {
  const [{ loadPython }, { traceProgram }] = await Promise.all([import('../../lib/runtimes/pyodide'), import('../../lib/pyviz/trace')]);
  const py = await loadPython(runtimeBase);
  return traceProgram(py, code, opts);
}

/** Loads the runtime (if needed) and traces `code`. Rejects with a readable Error. */
export async function traceInBrowser(code: string, opts: TraceOptions, runtimeBase: string): Promise<RawTrace> {
  if (useFallback || typeof Worker === 'undefined') return traceOnMainThread(code, opts, runtimeBase);
  try {
    await start(runtimeBase);
  } catch (e) {
    // Module workers unsupported (or blocked): trace on the main thread instead.
    if (e instanceof Error && /worker/i.test(e.message)) {
      useFallback = true;
      return traceOnMainThread(code, opts, runtimeBase);
    }
    throw e;
  }
  const r = await send({ type: 'trace', code, opts }, TRACE_TIMEOUT);
  if (!r.ok) throw new Error(r.error);
  return r.trace!;
}
