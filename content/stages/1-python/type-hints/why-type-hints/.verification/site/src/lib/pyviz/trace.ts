/**
 * Runs the tracer (tracer.py) in a Pyodide instance and returns the parsed raw trace.
 * Used by the visualizer's worker, by its main-thread fallback and by the unit tests (Node).
 * Owner: pyviz.
 */
import TRACER_SOURCE from './tracer.py?raw';
import type { RawTrace, TraceOptions } from './types';

/** Minimal Pyodide surface the tracer needs (matches pyodide's PyodideAPI). */
export interface PyRuntime {
  runPythonAsync(code: string): Promise<unknown>;
  globals: { set(name: string, v: unknown): void };
}

export { TRACER_SOURCE };
export const DEFAULT_MAX_STEPS = 600;

const installed = new WeakSet<object>();

export async function traceProgram(py: PyRuntime, code: string, opts: TraceOptions = {}): Promise<RawTrace> {
  if (!installed.has(py)) {
    await py.runPythonAsync(TRACER_SOURCE);
    installed.add(py);
  }
  py.globals.set('__sea_viz_src', code);
  const objects = opts.objects ? 'True' : 'False';
  const max = Math.max(10, Math.min(5000, Math.floor(opts.maxSteps ?? DEFAULT_MAX_STEPS)));
  const raw = (await py.runPythonAsync(`__sea_viz(__sea_viz_src, max_steps=${max}, objects=${objects})`)) as string;
  return JSON.parse(raw) as RawTrace;
}
