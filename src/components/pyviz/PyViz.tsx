/**
 * Python execution visualizer island (SPEC 6.1).
 * OWNER: pyviz — replace in place; keep the default export and PyVizIslandProps.
 *
 * Foundation minimal implementation: runs the code once under sys.settrace in Pyodide,
 * records a snapshot per executed line (line number, function, locals as repr strings,
 * stdout so far), then lets the learner step forward/back. No heap/arrow diagram yet —
 * that is the pyviz team's frames-and-objects SVG.
 */
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Play, SkipBack } from 'lucide-react';
import type { PyVizIslandProps } from '../../contracts/islands';
import { loadPython } from '../../lib/runtimes/pyodide';

interface Step {
  line: number;
  func: string;
  event: string;
  locals: [string, string][];
  stdout: string;
}

const TRACER = `
import sys, io, json
def __sea_trace(src):
    steps, buf = [], io.StringIO()
    old = sys.stdout
    def tracer(frame, event, arg):
        if frame.f_code.co_filename != "<viz>":
            return tracer
        if event in ("line", "return", "exception"):
            loc = [(k, repr(v)[:80]) for k, v in frame.f_locals.items() if not k.startswith("__")]
            steps.append({"line": frame.f_lineno, "func": frame.f_code.co_name, "event": event, "locals": loc, "stdout": buf.getvalue()})
            if len(steps) > 500:
                raise RuntimeError("Stopped after 500 steps")
        return tracer
    sys.stdout = buf
    err = None
    try:
        sys.settrace(tracer)
        exec(compile(src, "<viz>", "exec"), {"__name__": "__main__"})
    except Exception as e:
        err = f"{type(e).__name__}: {e}"
    finally:
        sys.settrace(None)
        sys.stdout = old
    return json.dumps({"steps": steps, "error": err, "stdout": buf.getvalue()})
`;

export default function PyViz({ code, title, runtimeBase }: PyVizIslandProps) {
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const lines = code.replace(/\n$/, '').split('\n');

  const start = useCallback(async () => {
    setState('loading');
    try {
      const py = await loadPython(runtimeBase);
      await py.runPythonAsync(TRACER);
      py.globals.set('__sea_src', code);
      const raw = (await py.runPythonAsync('__sea_trace(__sea_src)')) as string;
      const res = JSON.parse(raw) as { steps: Step[]; error: string | null };
      setSteps(res.steps);
      setError(res.error);
      setI(0);
      setState('ready');
    } catch (e) {
      setError((e as Error).message);
      setState('error');
    }
  }, [code, runtimeBase]);

  useEffect(() => {
    if (state !== 'ready') return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.target as HTMLElement).closest?.('[data-pyviz]')) return;
      if (e.key === 'ArrowRight') setI((x) => Math.min(x + 1, (steps?.length ?? 1) - 1));
      if (e.key === 'ArrowLeft') setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, steps]);

  const step = steps?.[i];
  return (
    <section className="pyviz not-prose" data-pyviz aria-label={title ? `Execution visualizer: ${title}` : 'Execution visualizer'}>
      <div className="runnable-bar">
        <span className="runnable-label">
          <span className="badge badge-accent">Visualizer</span>
          {title && <span className="code-title">{title}</span>}
        </span>
        {state === 'ready' && steps ? (
          <span className="flex items-center gap-1" role="group" aria-label="Step controls">
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setI(0)} aria-label="First step" disabled={i === 0}>
              <SkipBack size={14} aria-hidden />
            </button>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setI((x) => Math.max(0, x - 1))} aria-label="Previous step" disabled={i === 0}>
              <ChevronLeft size={16} aria-hidden />
            </button>
            <span className="code-chip min-w-[5.5rem] text-center" aria-live="polite">
              Step {i + 1} / {steps.length}
            </span>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setI((x) => Math.min(steps.length - 1, x + 1))} aria-label="Next step" disabled={i >= steps.length - 1}>
              <ChevronRight size={16} aria-hidden />
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={start} disabled={state === 'loading'}>
            {state === 'loading' ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Play size={13} aria-hidden />}
            {state === 'loading' ? 'Tracing…' : 'Visualize'}
          </button>
        )}
      </div>
      <div className="pyviz-grid">
        <ol className="pyviz-code" aria-label="Source code">
          {lines.map((l, n) => (
            <li key={n} data-current={step?.line === n + 1 ? 'true' : undefined} aria-current={step?.line === n + 1 ? 'step' : undefined}>
              <span className="pyviz-ln" aria-hidden>
                {n + 1}
              </span>
              <code>{l || ' '}</code>
            </li>
          ))}
        </ol>
        <div className="pyviz-state">
          {state !== 'ready' || !step ? (
            <p className="hint p-4">{state === 'error' ? `Could not run: ${error}` : 'Press Visualize to run the code step by step. Each step shows the current line and the local variables.'}</p>
          ) : (
            <>
              <div className="pyviz-frame">
                <div className="runnable-pane-head">
                  Frame <code>{step.func === '<module>' ? 'module' : `${step.func}()`}</code>
                  <span className="hint">{step.event}</span>
                </div>
                {step.locals.length ? (
                  <table className="table">
                    <tbody>
                      {step.locals.map(([k, v]) => (
                        <tr key={k}>
                          <th scope="row" className="font-mono normal-case tracking-normal text-fg">
                            {k}
                          </th>
                          <td className="font-mono text-sm">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="hint px-4 py-3">No names bound yet.</p>
                )}
              </div>
              <div>
                <div className="runnable-pane-head">Output so far</div>
                <pre className="console">{step.stdout || ' '}</pre>
              </div>
              {error && i === steps!.length - 1 && <pre className="console" data-stream="stderr">{error}</pre>}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
