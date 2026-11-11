/**
 * Binary search explorer: lo / mid / hi on a sorted list, exact match, bisect_left and
 * bisect_right, compared with a linear scan. Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { BS_CODE, binarySearch, linearComparisons, type BSState, type BSVariant } from '../../../lib/lab/binary-search';
import { parseInteger, parseNumberList, randomDistinctInts, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, CodePanel, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'binary-search',
  title: 'Binary search',
  summary: 'Search a sorted list by halving the range: watch lo, mid and hi move, try bisect_left and bisect_right, and count comparisons against a linear scan.',
  category: 'algorithms',
  stage: 2,
  lessons: ['s2/searching/binary-search', 's2/searching/lower-and-upper-bound', 's2/searching/first-and-last-occurrence', 's2/searching/binary-search-on-the-answer', 's2/searching/linear-search', 's2/algorithms/searching'],
  tags: ['binary search', 'bisect', 'divide and conquer', 'O(log n)'],
  height: 600,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  values: number[];
  target: number;
  variant: BSVariant;
}

const DEFAULT = [2, 5, 8, 12, 16, 23, 38, 38, 56, 72, 91];

export default function BinarySearchExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const vals0 = Array.isArray(initial.values) ? initial.values.map(Number).slice(0, 32) : DEFAULT;
  const [variant, setVariant] = useState<BSVariant>(initial.variant === 'lower' || initial.variant === 'upper' ? initial.variant : 'exact');
  const [list, setList] = useState(vals0.join(', '));
  const [target, setTarget] = useState(String(initial.target ?? 23));
  const [err, setErr] = useState<string | null>(null);
  const first = useMemo(() => binarySearch(vals0, Number(initial.target ?? 23), variant), []);
  const trace = useTrace<BSState>(first.frames[0]!.state, 'Binary search needs a sorted list.', 'Each comparison with the middle element discards half of what is left, so 1,000,000 items take at most 20 comparisons.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;

  const go = (v: BSVariant = variant, vals?: number[]) => {
    let a = vals;
    if (!a) {
      const r = parseNumberList(list, { min: -999, max: 999, limit: 32 });
      if (r.error) return setErr(r.error);
      a = r.values;
    }
    const t = parseInteger(target, { min: -999, max: 999 });
    if (t.error) return setErr(t.error);
    setErr(null);
    const sorted = [...a].sort((x, y) => x - y);
    setList(sorted.join(', '));
    trace.run(binarySearch(sorted, t.value!, v));
  };

  const t = Number(target);
  const linear = Number.isFinite(t) ? linearComparisons(s.a, t, variant) : 0;
  const ptr = (i: number) => [i === s.lo ? 'lo' : '', i === s.mid ? 'mid' : '', i === s.hi ? 'hi' : ''].filter(Boolean).join(' ');

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Search">
          <Field label="Target" value={target} onChange={setTarget} onEnter={() => go()} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => go()}>
            Search
          </button>
        </ToolGroup>
        <Segmented
          label="Variant"
          value={variant}
          options={[
            { value: 'exact', label: 'Exact match' },
            { value: 'lower', label: 'bisect_left' },
            { value: 'upper', label: 'bisect_right' },
          ]}
          onChange={(v) => {
            setVariant(v);
            go(v);
          }}
        />
      </Toolbar>
      <Toolbar label="List">
        <Field label="Sorted list (sorted for you if not)" value={list} onChange={setList} onEnter={() => go()} width="lg" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(variant, randomDistinctInts(15, 1, 99))}>
          Random
        </button>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'n', value: s.a.length },
          { label: 'range [lo, hi)', value: `[${s.lo}, ${s.hi})` },
          { label: 'comparisons', value: s.comparisons },
          { label: 'linear scan would need', value: linear },
          { label: 'worst case', value: `⌊log₂ n⌋ + 1 = ${s.a.length ? Math.floor(Math.log2(s.a.length)) + 1 : 0}` },
        ]}
      />
      <div className="lab-split">
        <Canvas label="Sorted list with search bounds" minHeight={150}>
          <ol className="lab-cells bs-cells" aria-label={`Sorted list: ${s.a.join(', ')}. lo ${s.lo}, hi ${s.hi}${s.mid !== null ? `, mid ${s.mid}` : ''}`}>
            {s.a.map((v, i) => (
              <li key={i} className="lab-cell" data-mark={marks[i]}>
                {ptr(i) && <span className="lab-cell-ptr">{ptr(i)}</span>}
                {v}
                <span className="lab-cell-index" aria-hidden="true">
                  {i}
                </span>
              </li>
            ))}
            <li className="lab-cell bs-end" data-empty="true" aria-hidden="true">
              {s.hi === s.a.length || s.lo === s.a.length ? <span className="lab-cell-ptr">{[s.lo === s.a.length ? 'lo' : '', s.hi === s.a.length ? 'hi' : ''].filter(Boolean).join(' ')}</span> : null}
              <span className="lab-cell-index">{s.a.length}</span>
            </li>
          </ol>
        </Canvas>
        <CodePanel lines={BS_CODE[variant]} active={trace.frame.line} title={variant === 'exact' ? 'Binary search' : variant === 'lower' ? 'bisect.bisect_left' : 'bisect.bisect_right'} />
      </div>
      <Legend marks={['compare', 'found', 'muted']} labels={{ compare: 'mid', muted: 'discarded' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'binary search', average: 'O(log n)', worst: 'O(log n)', note: 'halves [lo, hi) each step' },
          { op: 'linear search', average: 'O(n)', worst: 'O(n)', note: 'works on unsorted data' },
          { op: 'bisect.insort', average: 'O(n)', worst: 'O(n)', note: 'finding the spot is O(log n); inserting into a list shifts elements' },
          { op: 'sort first, then search', average: 'O(n log n)', worst: 'O(n log n)', note: 'worth it when you search many times' },
        ]}
      />
      <About>
        <p>
          The invariant is the whole algorithm: the answer always lies in <code>[lo, hi)</code>. Each step shrinks that range and keeps the invariant true; when it is empty, <code>lo</code> is the answer. Most binary search bugs are off-by-one errors from mixing closed and half-open ranges.
        </p>
        <p>
          With duplicates, <code>bisect_left</code> returns the first position of a value and <code>bisect_right</code> the position just after the last, so <code>bisect_right − bisect_left</code> counts occurrences. The same idea searches any monotonic yes/no question (“binary search on the answer”).
        </p>
      </About>
    </LabRoot>
  );
}
