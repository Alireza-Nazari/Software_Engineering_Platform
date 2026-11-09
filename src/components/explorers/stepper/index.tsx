/**
 * Algorithm stepper: replays an author-written trace (code line, variables, an array with
 * pointers, output) one step at a time. Lessons embed it as
 *   <Explorer id="stepper" code={"…"} steps={[{ title, line, vars, array, pointers, marks }]} />
 * Without props it shows a find-the-maximum demo. Owner: lab-ds.
 */
import { useMemo } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { DEFAULT_CODE, defaultSteps, toOp, validateSteps, type AuthorStep, type StepperState } from '../../../lib/lab/stepper';
import type { Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { Canvas, CodePanel, KeyboardHint, LabRoot, Narration, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'stepper',
  title: 'Algorithm stepper',
  summary: 'Step forwards and backwards through an algorithm line by line, with variables, an array and its pointers, and printed output after every step.',
  category: 'algorithms',
  stage: 2,
  lessons: ['s2/analysis/what-is-an-algorithm', 's2/searching/linear-search'],
  tags: ['trace', 'stepper', 'variables', 'loop', 'dry run'],
  height: 520,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  code: string;
  steps: AuthorStep[];
  title: string;
}

export default function StepperExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const { code, op, error } = useMemo(() => {
    if (initial.steps !== undefined) {
      const v = validateSteps(initial.steps);
      if (v.error) return { code: [], op: toOp(defaultSteps()), error: v.error };
      return { code: typeof initial.code === 'string' ? initial.code.replace(/\n$/, '').split('\n') : [], op: toOp(v.steps, String(initial.title ?? 'trace')), error: undefined };
    }
    return { code: DEFAULT_CODE, op: toOp(defaultSteps(), 'find_max'), error: undefined };
  }, []);
  const first = op.frames[0]!;
  const trace = useTrace<StepperState>(first.state, first.title, first.detail, op);
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const ptrs = trace.frame.pointers ?? {};
  const ptrAt = (i: number) =>
    Object.entries(ptrs)
      .filter(([, v]) => v === i)
      .map(([k]) => k)
      .join(' ');

  return (
    <LabRoot title={String(initial.title ?? meta.title)} onKeyDown={trace.onKeyDown} standalone={standalone}>
      {error && (
        <p className="lab-error" role="alert">
          This stepper’s steps are invalid ({error}); showing the demo instead.
        </p>
      )}
      <div className="lab-split stepper-split">
        {code.length > 0 && <CodePanel lines={code} active={trace.frame.line} title="Code" />}
        <div className="lab-stack stepper-side">
          <section className="lab-panel" aria-label="Variables">
            <h3 className="lab-panel-title">Variables</h3>
            {s.vars.length ? (
              <dl className="lab-kv">
                {s.vars.map(([k, v]) => (
                  <div key={k} className="graph-adj">
                    <dt>{k}</dt>
                    <dd data-changed={s.changed.includes(k) ? 'true' : undefined} className="stepper-val">
                      {v}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="hint">No variables in scope.</p>
            )}
          </section>
          {s.output && (
            <section className="lab-panel" aria-label="Output">
              <h3 className="lab-panel-title">Output</h3>
              <pre className="stepper-out">{s.output}</pre>
            </section>
          )}
        </div>
      </div>
      {s.array && (
        <Canvas label="Array" minHeight={110}>
          <ol className="lab-cells bs-cells" aria-label={`Array: ${s.array.join(', ')}`}>
            {s.array.map((v, i) => (
              <li key={i} className="lab-cell" data-mark={marks[i]}>
                {ptrAt(i) && <span className="lab-cell-ptr">{ptrAt(i)}</span>}
                {v}
                <span className="lab-cell-index" aria-hidden="true">
                  {i}
                </span>
              </li>
            ))}
          </ol>
        </Canvas>
      )}
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
    </LabRoot>
  );
}
