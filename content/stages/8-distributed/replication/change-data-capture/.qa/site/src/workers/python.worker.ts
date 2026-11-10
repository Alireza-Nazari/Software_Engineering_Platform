/// <reference lib="webworker" />
/**
 * Python runner worker: loads Pyodide from the self-hosted /runtimes/pyodide/ folder (never a
 * CDN), runs learner code through the shared harness (src/lib/runners/harness.py), streams
 * stdout/stderr, serves input() and reports a structured result.
 *
 * Interrupts: when the page is cross-origin isolated the client passes a SharedArrayBuffer and
 * Stop / timeout raise KeyboardInterrupt in place; otherwise the client terminates this worker
 * and starts a new one. Owner: runners.
 */
import HARNESS from '../lib/runners/harness.py?raw';
import type { PyInitMessage, PyRunMessage, PyToMain } from '../lib/runners/protocol';
import { STDIN_BYTES, STDIN_FLAG, STDIN_LENGTH } from '../lib/runners/protocol';
import type { OutputChunk, RunResult } from '../lib/runners/types';

declare const self: DedicatedWorkerGlobalScope;

interface Pyodide {
  version: string;
  FS: { mkdirTree(path: string): void; writeFile(path: string, data: string): void };
  runPython(code: string): unknown;
  globals: { get(name: string): unknown };
  setStdout(o: { write: (b: Uint8Array) => number; isatty?: boolean }): void;
  setStderr(o: { write: (b: Uint8Array) => number; isatty?: boolean }): void;
  setStdin(o: { stdin: () => string | null; isatty?: boolean }): void;
  setInterruptBuffer(b: Uint8Array): void;
}

const post = (m: PyToMain) => self.postMessage(m);

let py: Pyodide | null = null;
let runJson: ((s: string) => string) | null = null;
let stdinControl: Int32Array | null = null;
let stdinData: Uint8Array | null = null;
let current = 0;

// ------------------------------------------------------------------ output batching

/** Hard cap per run so a runaway print loop cannot exhaust the page's memory. */
const MAX_OUTPUT_CHARS = 1_000_000;
let pending: OutputChunk | null = null;
let lastFlush = 0;
let windowStart = 0;
let windowWrites = 0;
let emitted = 0;
let truncated = false;
/** Text after the last newline on stdout: the input() prompt shown to the learner. */
let lastPrompt = '';

function flush() {
  if (pending && pending.text) post({ type: 'output', id: current, chunk: pending });
  pending = null;
  lastFlush = Date.now();
}

function emit(stream: OutputChunk['stream'], text: string) {
  if (!text) return;
  if (stream === 'stdout') {
    const nl = text.lastIndexOf('\n');
    lastPrompt = nl === -1 ? lastPrompt + text : text.slice(nl + 1);
  }
  if (emitted >= MAX_OUTPUT_CHARS) {
    if (!truncated) {
      truncated = true;
      flush();
      post({ type: 'output', id: current, chunk: { stream: 'system', text: `Output truncated after ${MAX_OUTPUT_CHARS.toLocaleString('en')} characters.` } });
    }
    return;
  }
  emitted += text.length;
  if (pending && pending.stream !== stream) flush();
  // Writes are posted immediately while the program prints at a human pace, so a line printed
  // right before a long computation or an infinite loop is always visible. Only in a burst
  // (more than 64 writes within 50 ms, e.g. print() in a tight loop) are writes coalesced into
  // one message per 16 ms or 8 KB. The worker cannot run timers while learner code runs, so
  // in that case only the last <16 ms of the burst waits for the next write or the end of the run.
  const now = Date.now();
  if (now - windowStart > 50) {
    windowStart = now;
    windowWrites = 0;
  }
  windowWrites++;
  if (!pending) pending = { stream, text: '' };
  pending.text += text;
  if (windowWrites <= 64 || pending.text.length > 8192 || now - lastFlush > 16) flush();
}

const decoders = { stdout: new TextDecoder(), stderr: new TextDecoder() };
const writer = (stream: 'stdout' | 'stderr') => ({
  isatty: false,
  write(buf: Uint8Array) {
    emit(stream, decoders[stream].decode(buf, { stream: true }));
    return buf.length;
  },
});

// ------------------------------------------------------------------ stdin

function readInteractive(prompt: string): string | null {
  if (!stdinControl || !stdinData) return null;
  flush();
  Atomics.store(stdinControl, STDIN_FLAG, 0);
  post({ type: 'input-request', id: current, prompt });
  Atomics.wait(stdinControl, STDIN_FLAG, 0);
  const flag = Atomics.load(stdinControl, STDIN_FLAG);
  Atomics.store(stdinControl, STDIN_FLAG, 0);
  if (flag !== 1) return null;
  const len = Math.min(Atomics.load(stdinControl, STDIN_LENGTH), STDIN_BYTES);
  // TextDecoder cannot read a SharedArrayBuffer view directly: copy first.
  return new TextDecoder().decode(stdinData.slice(0, len));
}

// ------------------------------------------------------------------ init

async function init(msg: PyInitMessage) {
  try {
    const mod = (await import(/* @vite-ignore */ `${msg.indexURL}pyodide.mjs`)) as {
      loadPyodide: (o: { indexURL: string; stdout?: (s: string) => void; stderr?: (s: string) => void }) => Promise<Pyodide>;
    };
    py = await mod.loadPyodide({ indexURL: msg.indexURL });
    if (msg.interrupt) py.setInterruptBuffer(new Uint8Array(msg.interrupt));
    if (msg.stdinControl && msg.stdinData) {
      stdinControl = new Int32Array(msg.stdinControl);
      stdinData = new Uint8Array(msg.stdinData);
    }
    py.FS.mkdirTree('/home/pyodide/.sea');
    py.FS.writeFile('/home/pyodide/.sea/sea_harness.py', HARNESS);
    py.runPython(
      [
        'import sys, json',
        "sys.path.insert(0, '/home/pyodide/.sea')",
        'import sea_harness',
        'def __sea_run_json(s):',
        '    return json.dumps(sea_harness.run(json.loads(s)))',
      ].join('\n'),
    );
    runJson = py.globals.get('__sea_run_json') as (s: string) => string;
    const setEcho = (py.runPython('sea_harness.set_echo') as (fn: (s: string) => void) => void);
    setEcho((line: string) => emit('stdin', line));
    const python = String(py.runPython('import platform; platform.python_version()'));
    py.setStdout(writer('stdout'));
    py.setStderr(writer('stderr'));
    post({ type: 'ready', version: py.version, python });
  } catch (err) {
    post({ type: 'init-error', message: (err as Error)?.message ?? String(err) });
  }
}

// ------------------------------------------------------------------ run

function run(msg: PyRunMessage) {
  current = msg.id;
  emitted = 0;
  truncated = false;
  pending = null;
  lastFlush = 0;
  windowStart = 0;
  windowWrites = 0;
  if (!py || !runJson) {
    post({ type: 'done', id: msg.id, result: { status: 'unavailable', durationMs: 0, note: 'The Python runtime is not loaded.' } });
    return;
  }
  const queue = [...msg.stdin];
  lastPrompt = '';
  py.setStdin({
    isatty: false,
    stdin: () => {
      if (queue.length) return queue.shift()!;
      if (msg.interactive) return readInteractive(lastPrompt);
      return null;
    },
  });
  const request = {
    files: Object.fromEntries(msg.files.map((f) => [f.name, f.content])),
    entry: msg.entry,
    mode: msg.mode,
    tests: msg.tests,
    seed: msg.seed,
    setup: msg.setup,
    workdir: '/home/pyodide/work',
    replay_input: !msg.interactive,
  };
  let result: RunResult;
  try {
    const raw = JSON.parse(runJson(JSON.stringify(request))) as {
      status: RunResult['status'];
      exit_code: number;
      prompt?: string;
      error?: RunResult['error'];
      tests?: RunResult['tests'];
      duration_ms: number;
    };
    result = { status: raw.status, exitCode: raw.exit_code, prompt: raw.prompt, error: raw.error, tests: raw.tests, durationMs: raw.duration_ms };
  } catch (err) {
    // Only reachable for failures of the runtime itself (the harness catches learner errors).
    result = { status: 'error', durationMs: 0, note: (err as Error)?.message ?? String(err) };
  }
  flush();
  post({ type: 'done', id: msg.id, result });
}

self.onmessage = (e: MessageEvent<PyInitMessage | PyRunMessage>) => {
  const msg = e.data;
  if (msg.type === 'init') void init(msg);
  else if (msg.type === 'run') run(msg);
};
