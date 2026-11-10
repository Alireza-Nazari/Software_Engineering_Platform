/**
 * Generic algorithm trace for the "stepper" explorer: lesson authors pass steps as JSON (code
 * line, variables, an array with pointers, output) and the explorer replays them. Includes the
 * default demo and validation of author-supplied steps. Pure. Owner: lab-ds.
 */
import type { Frame, Mark, Op, Tone } from './trace';

export interface AuthorStep {
  title: string;
  detail?: string;
  line?: number;
  vars?: Record<string, string | number | boolean | null>;
  array?: (string | number)[];
  /** Pointer name → array index, drawn above the cell (e.g. { i: 2, best: 1 }). */
  pointers?: Record<string, number>;
  /** Array index → mark. */
  marks?: Record<string, Mark>;
  output?: string;
  tone?: Tone;
}

export interface StepperState {
  vars: [string, string][];
  /** Variables whose value changed in this step. */
  changed: string[];
  array: string[] | null;
  output: string;
}

export const DEFAULT_CODE = ['def find_max(a):', '    best = a[0]', '    for i in range(1, len(a)):', '        if a[i] > best:', '            best = a[i]', '    return best', '', 'print(find_max([3, 9, 4, 12, 7]))'];

/** The default demo, generated so it is always consistent with the code. */
export function defaultSteps(a: number[] = [3, 9, 4, 12, 7]): AuthorStep[] {
  const steps: AuthorStep[] = [{ title: 'Call find_max with the list. A new frame is created with a bound to it.', line: 1, vars: { a: `[${a.join(', ')}]` }, array: a }];
  let best = a[0]!;
  steps.push({ title: `best = a[0] = ${best}. Assume the first element is the largest so far.`, line: 2, vars: { a: `[${a.join(', ')}]`, best }, array: a, pointers: { best: 0 }, marks: { 0: 'active' } });
  let bi = 0;
  for (let i = 1; i < a.length; i++) {
    steps.push({ title: `Loop: i = ${i}.`, line: 3, vars: { best, i }, array: a, pointers: { best: bi, i }, marks: { [bi]: 'active' } });
    const bigger = a[i]! > best;
    steps.push({ title: `Is a[${i}] = ${a[i]} > best = ${best}? ${bigger ? 'Yes.' : 'No, keep best.'}`, line: 4, vars: { best, i }, array: a, pointers: { best: bi, i }, marks: { [i]: 'compare', [bi]: 'active' } });
    if (bigger) {
      best = a[i]!;
      bi = i;
      steps.push({ title: `best = ${best}.`, line: 5, vars: { best, i }, array: a, pointers: { best: bi, i }, marks: { [bi]: 'new' } });
    }
  }
  steps.push({ title: `The loop ends after ${a.length - 1} comparisons: one pass, O(n). Return ${best}.`, line: 6, vars: { best }, array: a, pointers: { best: bi }, marks: { [bi]: 'found' }, tone: 'success' });
  steps.push({ title: `print shows ${best}.`, line: 8, vars: {}, output: String(best), tone: 'success' });
  return steps;
}

export function validateSteps(raw: unknown): { steps: AuthorStep[]; error?: string } {
  if (!Array.isArray(raw) || raw.length === 0) return { steps: [], error: 'steps must be a non-empty array' };
  const steps: AuthorStep[] = [];
  for (const [i, r] of raw.entries()) {
    if (!r || typeof r !== 'object' || typeof (r as AuthorStep).title !== 'string') return { steps: [], error: `step ${i + 1} needs a "title" string` };
    steps.push(r as AuthorStep);
  }
  return { steps };
}

function fmt(v: unknown): string {
  if (v === null) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  return String(v);
}

export function toOp(steps: AuthorStep[], label = 'trace'): Op<StepperState> {
  let prev: Record<string, string> = {};
  let out = '';
  const frames: Frame<StepperState>[] = steps.map((st) => {
    const vars = Object.entries(st.vars ?? {}).map(([k, v]) => [k, fmt(v)] as [string, string]);
    const changed = vars.filter(([k, v]) => prev[k] !== v).map(([k]) => k);
    prev = Object.fromEntries(vars);
    if (st.output) out = out ? `${out}\n${st.output}` : st.output;
    return {
      state: { vars, changed, array: st.array ? st.array.map(String) : null, output: out },
      title: st.title,
      detail: st.detail,
      line: st.line,
      tone: st.tone,
      marks: st.marks,
      pointers: st.pointers,
    };
  });
  return { label, frames };
}
