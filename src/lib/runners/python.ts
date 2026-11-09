/**
 * Python runtime client (main thread). One lazily created worker per page runs every Python
 * cell and the playground; runs are serialized. Pyodide loads from the self-hosted
 * `${runtimeBase}pyodide/` folder on the first run only.
 *
 * Timeouts and Stop: with cross-origin isolation (SharedArrayBuffer) we raise
 * KeyboardInterrupt through Pyodide's interrupt buffer and keep the warm runtime; otherwise
 * (the common case on static hosting) the worker is terminated and recreated on the next run.
 * input(): interactive through a SharedArrayBuffer when available, otherwise the caller
 * replays the program with the lines typed so far (status "need-input"). Owner: runners.
 */
import type { PyInitMessage, PyRunMessage, PyToMain } from './protocol';
import { STDIN_BYTES, STDIN_FLAG, STDIN_LENGTH } from './protocol';
import type { PythonRunOptions, RunResult } from './types';
import { seedsBaseFrom } from './paths';

export const DEFAULT_PY_TIMEOUT_MS = 10_000;

/** True when SharedArrayBuffer can be shared with workers (needs COOP + COEP headers). */
export function sharedMemoryAvailable(): boolean {
  return typeof SharedArrayBuffer !== 'undefined' && (globalThis as { crossOriginIsolated?: boolean }).crossOriginIsolated === true;
}

interface Ready {
  version: string;
  python: string;
}

const setupCache = new Map<string, Promise<string>>();
async function fetchSetup(runtimeBase: string, name: string): Promise<string> {
  if (!/^[\w-]+$/.test(name)) throw new Error(`Invalid setup name "${name}"`);
  const url = `${seedsBaseFrom(runtimeBase)}python/${name}.py`;
  let p = setupCache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Setup module "${name}" was not found (${r.status}).`);
      return r.text();
    });
    p.catch(() => setupCache.delete(url));
    setupCache.set(url, p);
  }
  return p;
}

export class PythonRuntime {
  private worker: Worker | null = null;
  private ready: Promise<Ready> | null = null;
  private nextId = 1;
  private queue: Promise<unknown> = Promise.resolve();
  private interrupt: Uint8Array | null = null;
  private stdinControl: Int32Array | null = null;
  private stdinData: Uint8Array | null = null;
  info: Ready | null = null;

  constructor(readonly runtimeBase: string) {}

  get loaded(): boolean {
    return this.info !== null;
  }

  get interactiveInput(): boolean {
    return this.stdinControl !== null;
  }

  /** Starts the worker and loads Pyodide (idempotent). */
  start(): Promise<Ready> {
    if (this.ready) return this.ready;
    const indexURL = new URL(`${this.runtimeBase}pyodide/`, globalThis.location?.href).href;
    const worker = new Worker(new URL('../../workers/python.worker.ts', import.meta.url), { type: 'module', name: 'sea-python' });
    this.worker = worker;
    const init: PyInitMessage = { type: 'init', indexURL };
    if (sharedMemoryAvailable()) {
      const interrupt = new SharedArrayBuffer(1);
      const control = new SharedArrayBuffer(8);
      const data = new SharedArrayBuffer(STDIN_BYTES);
      this.interrupt = new Uint8Array(interrupt);
      this.stdinControl = new Int32Array(control);
      this.stdinData = new Uint8Array(data);
      Object.assign(init, { interrupt, stdinControl: control, stdinData: data });
    }
    this.ready = new Promise<Ready>((resolve, reject) => {
      const onMessage = (e: MessageEvent<PyToMain>) => {
        if (e.data.type === 'ready') {
          worker.removeEventListener('message', onMessage);
          this.info = { version: e.data.version, python: e.data.python };
          resolve(this.info);
        } else if (e.data.type === 'init-error') {
          worker.removeEventListener('message', onMessage);
          reject(new Error(e.data.message));
        }
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', (e) => reject(new Error(e.message || 'The Python worker failed to start.')), { once: true });
      worker.postMessage(init);
    });
    this.ready.catch(() => this.reset());
    return this.ready;
  }

  /** Kills the worker; the next run starts a fresh one. */
  reset(): void {
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
    this.info = null;
    this.interrupt = this.stdinControl = this.stdinData = null;
  }

  run(opts: PythonRunOptions): Promise<RunResult> {
    const job = this.queue.then(() => this.runNow(opts));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async runNow(opts: PythonRunOptions): Promise<RunResult> {
    if (opts.signal?.aborted) return { status: 'stopped', durationMs: 0, note: 'Stopped before it started.' };
    const t0 = performance.now();
    if (!this.info) opts.onPhase?.('loading');
    try {
      await this.start();
    } catch (err) {
      return {
        status: 'unavailable',
        durationMs: 0,
        note: `The Python runtime could not be loaded from ${this.runtimeBase}pyodide/. ${(err as Error).message}`.trim(),
      };
    }
    let setup: { name: string; code: string } | undefined;
    if (opts.setup) {
      try {
        setup = { name: opts.setup, code: await fetchSetup(this.runtimeBase, opts.setup) };
      } catch (err) {
        return { status: 'unavailable', durationMs: 0, note: (err as Error).message };
      }
    }
    opts.onPhase?.('running');
    const worker = this.worker!;
    const id = this.nextId++;
    const timeoutMs = opts.timeoutMs ?? DEFAULT_PY_TIMEOUT_MS;
    const interactive = this.interactiveInput && !!opts.onInput;

    return new Promise<RunResult>((resolve) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let hardTimer: ReturnType<typeof setTimeout> | undefined;
      let stopReason: 'timeout' | 'stopped' | null = null;

      const finish = (r: RunResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(hardTimer);
        worker.removeEventListener('message', onMessage);
        opts.signal?.removeEventListener('abort', onAbort);
        resolve(r);
      };
      const halt = (reason: 'timeout' | 'stopped') => {
        if (settled || stopReason) return;
        stopReason = reason;
        const note =
          reason === 'timeout'
            ? `Stopped after ${Math.round(timeoutMs / 1000)} s. An infinite loop is the usual cause; check the loop condition.`
            : 'Stopped.';
        if (this.interrupt) {
          // Raise KeyboardInterrupt in place; fall back to a restart if the code ignores it.
          this.interrupt[0] = 2;
          if (this.stdinControl) {
            Atomics.store(this.stdinControl, STDIN_FLAG, 2);
            Atomics.notify(this.stdinControl, STDIN_FLAG);
          }
          hardTimer = setTimeout(() => {
            this.reset();
            finish({ status: reason, durationMs: performance.now() - t0, note: `${note} The Python runtime was restarted.` });
          }, 1500);
        } else {
          this.reset();
          finish({ status: reason, durationMs: performance.now() - t0, note: `${note} The Python runtime was restarted.` });
        }
      };
      const arm = () => {
        clearTimeout(timer);
        if (timeoutMs > 0) timer = setTimeout(() => halt('timeout'), timeoutMs);
      };
      const onAbort = () => halt('stopped');

      const onMessage = (e: MessageEvent<PyToMain>) => {
        const m = e.data;
        if (!('id' in m) || m.id !== id) return;
        if (m.type === 'output') opts.onOutput?.(m.chunk);
        else if (m.type === 'input-request') {
          clearTimeout(timer); // waiting for the learner never counts toward the timeout
          const ask = opts.onInput ? opts.onInput(m.prompt) : Promise.resolve(null);
          void ask.then((line) => {
            if (settled || !this.stdinControl || !this.stdinData) return;
            if (line === null) {
              Atomics.store(this.stdinControl, STDIN_FLAG, 2);
            } else {
              const bytes = new TextEncoder().encode(line.endsWith('\n') ? line : `${line}\n`).slice(0, STDIN_BYTES);
              this.stdinData.set(bytes);
              Atomics.store(this.stdinControl, STDIN_LENGTH, bytes.length);
              Atomics.store(this.stdinControl, STDIN_FLAG, 1);
            }
            Atomics.notify(this.stdinControl, STDIN_FLAG);
            arm();
          });
        } else if (m.type === 'done') {
          if (this.interrupt) this.interrupt[0] = 0;
          const r = m.result;
          if (stopReason) {
            finish({ ...r, status: stopReason, note: stopReason === 'timeout' ? `Stopped after ${Math.round(timeoutMs / 1000)} s. An infinite loop is the usual cause; check the loop condition.` : 'Stopped.' });
          } else finish(r);
        }
      };
      worker.addEventListener('message', onMessage);
      opts.signal?.addEventListener('abort', onAbort);
      arm();
      const msg: PyRunMessage = {
        type: 'run',
        id,
        files: opts.files,
        entry: opts.entry,
        mode: opts.mode ?? 'run',
        tests: opts.tests,
        seed: opts.seed,
        setup,
        stdin: opts.stdin ?? [],
        interactive,
      };
      worker.postMessage(msg);
    });
  }
}

const runtimes = new Map<string, PythonRuntime>();

/** The page-wide Python runtime for a runtime base URL. */
export function getPythonRuntime(runtimeBase: string): PythonRuntime {
  let rt = runtimes.get(runtimeBase);
  if (!rt) {
    rt = new PythonRuntime(runtimeBase);
    runtimes.set(runtimeBase, rt);
  }
  return rt;
}
