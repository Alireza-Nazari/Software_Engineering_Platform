/// <reference lib="webworker" />
/**
 * Dedicated Pyodide worker for the execution visualizer. Tracing runs off the main thread so a
 * long or endless program never freezes the page; the client terminates this worker on timeout.
 * Protocol (see runtime.ts):
 *   in  { id, type: 'init', indexURL }                → out { id, ok: true }
 *   in  { id, type: 'trace', code, opts }             → out { id, ok: true, trace } | { id, ok: false, error }
 * Owner: pyviz.
 */
import { traceProgram, type PyRuntime } from '../../lib/pyviz/trace';
import type { TraceOptions } from '../../lib/pyviz/types';

type Msg = { id: number; type: 'init'; indexURL: string } | { id: number; type: 'trace'; code: string; opts: TraceOptions };

let py: Promise<PyRuntime> | null = null;
let indexURL = '';

function load(): Promise<PyRuntime> {
  py ??= (async () => {
    const mod = (await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<PyRuntime> };
    return mod.loadPyodide({ indexURL });
  })();
  py.catch(() => (py = null));
  return py;
}

self.onmessage = async (e: MessageEvent<Msg>) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      indexURL = m.indexURL;
      await load();
      self.postMessage({ id: m.id, ok: true });
      return;
    }
    const trace = await traceProgram(await load(), m.code, m.opts);
    self.postMessage({ id: m.id, ok: true, trace });
  } catch (err) {
    self.postMessage({ id: m.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
