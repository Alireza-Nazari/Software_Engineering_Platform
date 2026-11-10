/**
 * React hook shared by RunnableCell and the playground: runs Python / SQL / TypeScript,
 * streams output into state (batched per animation frame), handles input() (interactive when
 * SharedArrayBuffer is available, otherwise by replaying the program with the lines typed so
 * far), Stop, and timeouts. Runtimes are imported lazily so pages ship no runner code until
 * the first run. Owner: runners.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OutputChunk, RunFile, RunLang, RunResult } from '../../lib/runners/types';

export type RunnerPhase = 'idle' | 'loading' | 'running' | 'input' | 'done';

export interface RunRequest {
  lang: RunLang;
  /** Python: every file of the project; SQL / TS: the single file to run. */
  files: RunFile[];
  entry: string;
  mode?: 'run' | 'test';
  tests?: string;
  seed?: string;
  /** Python: setup module; SQL: seed database id. */
  setup?: string;
  timeoutMs?: number;
}

export interface RunnerState {
  phase: RunnerPhase;
  chunks: OutputChunk[];
  result: RunResult | null;
  /** The prompt of the pending input() call (phase "input"). */
  prompt: string;
  /** Lines typed so far in this run. */
  stdin: string[];
  /** Lines replayed when the runtime cannot block on input(). */
  replaying: boolean;
}

const INITIAL: RunnerState = { phase: 'idle', chunks: [], result: null, prompt: '', stdin: [], replaying: false };
const MAX_UI_CHARS = 1_200_000;

function appendChunk(list: OutputChunk[], c: OutputChunk): OutputChunk[] {
  const last = list[list.length - 1];
  if (last && last.stream === c.stream) return [...list.slice(0, -1), { stream: c.stream, text: last.text + c.text }];
  return [...list, c];
}

/** Text a program printed (stdout + stderr in order), the thing compared with ```output. */
export function printedText(chunks: OutputChunk[]): string {
  return chunks
    .filter((c) => c.stream === 'stdout' || c.stream === 'stderr')
    .map((c) => c.text)
    .join('');
}

export function useRunner(runtimeBase: string) {
  const [state, setState] = useState<RunnerState>(INITIAL);
  const abort = useRef<AbortController | null>(null);
  const request = useRef<RunRequest | null>(null);
  const inputResolver = useRef<((line: string | null) => void) | null>(null);
  const buffer = useRef<OutputChunk[]>([]);
  const frame = useRef<number | null>(null);
  const size = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abort.current?.abort();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  const flushOutput = useCallback(() => {
    frame.current = null;
    const pending = buffer.current;
    if (!pending.length || !mounted.current) return;
    buffer.current = [];
    setState((s) => ({ ...s, chunks: pending.reduce(appendChunk, s.chunks) }));
  }, []);

  const onOutput = useCallback(
    (c: OutputChunk) => {
      if (size.current > MAX_UI_CHARS) return;
      size.current += c.text.length;
      buffer.current.push(c);
      if (frame.current === null) frame.current = requestAnimationFrame(flushOutput);
    },
    [flushOutput],
  );

  const execute = useCallback(
    async (req: RunRequest, stdin: string[], replay: boolean) => {
      abort.current?.abort();
      const ctrl = new AbortController();
      abort.current = ctrl;
      request.current = req;
      buffer.current = [];
      size.current = 0;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      // A replay re-prints what the learner already saw; keep it on screen until the new
      // output arrives so the console does not flicker.
      setState((s) => ({ ...s, phase: 'running', chunks: replay ? s.chunks : [], result: null, prompt: '', stdin, replaying: replay }));
      let replacedReplay = !replay;
      const out = (c: OutputChunk) => {
        if (!replacedReplay) {
          replacedReplay = true;
          setState((s) => ({ ...s, chunks: [] }));
        }
        onOutput(c);
      };
      const onPhase = (p: 'loading' | 'running') => mounted.current && setState((s) => ({ ...s, phase: p }));
      let result: RunResult;
      const file = req.files.find((f) => f.name === req.entry) ?? req.files[0] ?? { name: req.entry, content: '' };
      if (req.lang === 'python') {
        const { getPythonRuntime } = await import('../../lib/runners/python');
        const rt = getPythonRuntime(runtimeBase);
        result = await rt.run({
          files: req.files,
          entry: req.entry,
          mode: req.mode,
          tests: req.tests,
          seed: req.seed,
          setup: req.setup,
          stdin,
          timeoutMs: req.timeoutMs,
          onOutput: out,
          onPhase,
          signal: ctrl.signal,
          onInput: (prompt) =>
            new Promise<string | null>((resolve) => {
              flushOutput();
              inputResolver.current = resolve;
              if (mounted.current) setState((s) => ({ ...s, phase: 'input', prompt }));
            }),
        });
      } else if (req.lang === 'sql') {
        const { getSqlRuntime } = await import('../../lib/runners/sql');
        result = await getSqlRuntime(runtimeBase).run(file.content, { seed: req.setup, timeoutMs: req.timeoutMs, signal: ctrl.signal, onPhase });
      } else {
        const { runTypeScript } = await import('../../lib/runners/ts');
        result = await runTypeScript(file.content, { timeoutMs: req.timeoutMs, signal: ctrl.signal, onOutput: out, onPhase });
      }
      if (!mounted.current || abort.current !== ctrl) return;
      if (!replacedReplay) setState((s) => ({ ...s, chunks: [] }));
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      flushOutput();
      if (result.status === 'need-input') {
        setState((s) => ({ ...s, phase: 'input', prompt: result.prompt ?? '', result: null, replaying: false }));
        return;
      }
      if (result.note && (result.status === 'timeout' || result.status === 'stopped' || result.status === 'unavailable' || (result.status === 'error' && !result.error && req.lang === 'python'))) {
        onOutput({ stream: 'system', text: result.note });
        flushOutput();
      }
      setState((s) => ({ ...s, phase: 'done', result, replaying: false }));
    },
    [flushOutput, onOutput, runtimeBase],
  );

  /** Runs a request; `stdin` = lines already provided for input() (the playground's Input tab). */
  const run = useCallback((req: RunRequest, stdin: string[] = []) => execute(req, stdin, false), [execute]);

  const submitInput = useCallback(
    (line: string) => {
      const resolve = inputResolver.current;
      if (resolve) {
        // Interactive mode: the program is blocked in input(); hand the line over.
        inputResolver.current = null;
        setState((s) => ({ ...s, phase: 'running', prompt: '', stdin: [...s.stdin, line] }));
        resolve(line);
        return;
      }
      const req = request.current;
      if (!req) return;
      void execute(req, [...state.stdin, line], true);
    },
    [execute, state.stdin],
  );

  const stop = useCallback(() => {
    if (inputResolver.current) {
      inputResolver.current(null);
      inputResolver.current = null;
    }
    if (state.phase === 'input' && !abort.current) return;
    if (state.phase === 'input' && request.current) {
      // Replay mode: nothing is running; just end the run.
      abort.current?.abort();
      setState((s) => ({ ...s, phase: 'done', prompt: '', result: { status: 'stopped', durationMs: 0, note: 'Stopped while waiting for input.' } }));
      return;
    }
    abort.current?.abort();
  }, [state.phase]);

  const clear = useCallback(() => {
    abort.current?.abort();
    abort.current = null;
    inputResolver.current = null;
    setState(INITIAL);
  }, []);

  return { state, run, stop, submitInput, clear };
}
