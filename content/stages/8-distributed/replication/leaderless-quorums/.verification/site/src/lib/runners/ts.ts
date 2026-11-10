/**
 * TypeScript / JavaScript runtime client: a fresh module worker (src/workers/ts.worker.ts,
 * Sucrase bundled in) per run; terminated on completion, timeout or Stop. Owner: runners.
 */
import type { TsRunMessage, TsToMain } from './protocol';
import type { OutputChunk, RunResult } from './types';

export const DEFAULT_TS_TIMEOUT_MS = 5_000;

export function runTypeScript(
  code: string,
  opts: { timeoutMs?: number; signal?: AbortSignal; onOutput?: (c: OutputChunk) => void; onPhase?: (p: 'loading' | 'running') => void } = {},
): Promise<RunResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TS_TIMEOUT_MS;
  opts.onPhase?.('running');
  const t0 = performance.now();
  let worker: Worker;
  try {
    worker = new Worker(new URL('../../workers/ts.worker.ts', import.meta.url), { type: 'module', name: 'sea-ts' });
  } catch (err) {
    return Promise.resolve({ status: 'unavailable', durationMs: 0, note: `The TypeScript runner could not start. ${(err as Error).message}` });
  }
  return new Promise<RunResult>((resolve) => {
    let failed = false;
    let done = false;
    const finish = (r: RunResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      opts.signal?.removeEventListener('abort', onAbort);
      worker.terminate();
      resolve(r);
    };
    const onAbort = () => finish({ status: 'stopped', durationMs: performance.now() - t0, note: 'Stopped.' });
    const timer = setTimeout(
      () => finish({ status: 'timeout', durationMs: performance.now() - t0, note: `Stopped after ${Math.round(timeoutMs / 1000)} s. An infinite loop or a timer that is never cleared is the usual cause.` }),
      timeoutMs,
    );
    worker.onmessage = (e: MessageEvent<TsToMain>) => {
      const m = e.data;
      if (m.type === 'output') {
        if (m.chunk.stream === 'stderr' && m.chunk.text.startsWith('Uncaught')) failed = true;
        opts.onOutput?.(m.chunk);
      } else if (m.type === 'done') finish({ status: m.ok && !failed ? 'ok' : 'error', durationMs: m.durationMs });
    };
    worker.onerror = (e) => {
      e.preventDefault();
      finish({ status: 'unavailable', durationMs: performance.now() - t0, note: `The TypeScript runner failed. ${e.message ?? ''}`.trim() });
    };
    opts.signal?.addEventListener('abort', onAbort);
    const msg: TsRunMessage = { type: 'run', id: 1, code };
    worker.postMessage(msg);
  });
}
