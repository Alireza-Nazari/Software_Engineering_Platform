/**
 * Sorting explorer: six algorithms on your own input, step by step, with comparisons and writes
 * counted and the pseudo-code line highlighted. Owner: lab-ds.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { ALGO_INFO, SORT_MAX, sortTrace, type SortAlgo, type SortState } from '../../../lib/lab/sorting';
import { parseNumberList, randomInts, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, CodePanel, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'sorting',
  title: 'Sorting algorithms',
  summary: 'Run bubble, selection, insertion, merge, quick and heap sort on your own input and compare their comparisons, writes and behaviour step by step.',
  category: 'algorithms',
  stage: 2,
  lessons: ['s2/elementary-sorting/bubble-sort', 's2/elementary-sorting/selection-sort', 's2/elementary-sorting/insertion-sort', 's2/elementary-sorting/stability', 's2/efficient-sorting/merge-sort', 's2/efficient-sorting/quicksort-partitioning', 's2/efficient-sorting/quicksort-pivots-and-worst-case', 's2/efficient-sorting/heap-sort', 's2/algorithms/sorting-part-1', 's2/algorithms/sorting-part-2', 's1/collections/list-sorting'],
  tags: ['sorting', 'merge sort', 'quicksort', 'insertion sort', 'stability'],
  height: 680,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  algo: SortAlgo;
  values: number[];
}

const ALGOS = Object.keys(ALGO_INFO) as SortAlgo[];
const DEFAULT = [38, 27, 43, 3, 9, 82, 10, 55, 21, 64];

function presets(kind: 'random' | 'reversed' | 'nearly' | 'few'): number[] {
  if (kind === 'random') return randomInts(10, 1, 99);
  if (kind === 'reversed') return [90, 81, 72, 63, 54, 45, 36, 27, 18, 9];
  if (kind === 'nearly') return [5, 12, 18, 16, 27, 33, 41, 39, 52, 60];
  return [3, 7, 3, 1, 7, 3, 1, 7, 1, 3];
}

export default function SortingExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const algo0: SortAlgo = ALGOS.includes(initial.algo as SortAlgo) ? (initial.algo as SortAlgo) : 'insertion';
  const vals0 = Array.isArray(initial.values) ? initial.values.map(Number).slice(0, SORT_MAX) : DEFAULT;
  const [algo, setAlgo] = useState<SortAlgo>(algo0);
  const [input, setInput] = useState(vals0.join(', '));
  const [err, setErr] = useState<string | null>(null);
  const first = useMemo(() => sortTrace(algo0, vals0), []);
  const trace = useTrace<SortState>(first.frames[0]!.state, 'Pick an algorithm and press Sort.', 'Every comparison and every write is counted. Try the same input with different algorithms, then try reversed and nearly-sorted inputs.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const info = ALGO_INFO[algo];

  const parse = (): number[] | undefined => {
    const r = parseNumberList(input, { min: 0, max: 99, limit: SORT_MAX });
    setErr(r.error ?? null);
    return r.error ? undefined : r.values;
  };
  const run = (vals?: number[], a: SortAlgo = algo) => {
    const v = vals ?? parse();
    if (!v) return;
    if (vals) {
      setInput(vals.join(', '));
      setErr(null);
    }
    trace.run(sortTrace(a, v));
  };
  const max = Math.max(1, ...s.a);

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <Segmented
          label="Algorithm"
          value={algo}
          options={ALGOS.map((a) => ({ value: a, label: ALGO_INFO[a].label }))}
          onChange={(a) => {
            setAlgo(a);
            const v = parse();
            if (v) trace.run(sortTrace(a, v));
          }}
        />
      </Toolbar>
      <Toolbar label="Input">
        <Field label={`Values (0–99, up to ${SORT_MAX})`} value={input} onChange={setInput} onEnter={() => run()} width="lg" />
        <ToolGroup>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => run()}>
            Sort
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(presets('random'))}>
            Random
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(presets('reversed'))}>
            Reversed
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(presets('nearly'))}>
            Nearly sorted
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => run(presets('few'))}>
            Few unique
          </button>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'comparisons', value: s.comparisons },
          { label: 'writes', value: s.writes, hint: 'Array element assignments (a swap is 2)' },
          { label: 'average', value: info.average },
          { label: 'worst', value: info.worst },
          { label: 'extra space', value: info.space },
          { label: 'stable', value: info.stable ? 'yes' : 'no', hint: 'Keeps equal keys in their original order' },
        ]}
      />
      <div className="lab-split">
        <Canvas label="Array as bars" minHeight={250}>
          <div className="lab-bars" role="img" aria-label={`Array: ${s.a.join(', ')}`}>
            {s.a.map((v, i) => (
              <span key={i} className="lab-bar" data-mark={marks[i]} style={{ '--h': `${Math.max(4, (v / max) * 100)}%` } as CSSProperties}>
                <span className="lab-bar-value">{v}</span>
              </span>
            ))}
          </div>
          {s.aux && (
            <div className="lab-row">
              <span className="lab-row-label">tmp</span>
              <ol className="lab-cells" aria-label={`Merge buffer: ${s.aux.map((x) => x ?? '_').join(', ')}`}>
                {s.aux.map((x, i) => (
                  <li key={i} className="lab-cell sort-aux" data-empty={x === null ? 'true' : undefined} data-mark={x !== null ? 'new' : undefined}>
                    {x ?? ''}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Canvas>
        <CodePanel lines={info.code} active={trace.frame.line} title={`${info.label} sort`} />
      </div>
      <Legend marks={['compare', 'active', 'pivot', 'path', 'new', 'sorted']} labels={{ active: 'moving', pivot: algo === 'selection' ? 'current minimum' : algo === 'insertion' ? 'key' : 'pivot', path: 'range being split' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        caption="Time and space of the six algorithms"
        rows={ALGOS.map((a) => ({ op: `${ALGO_INFO[a].label} sort`, average: ALGO_INFO[a].average, worst: ALGO_INFO[a].worst, note: `best ${ALGO_INFO[a].best}, space ${ALGO_INFO[a].space}, ${ALGO_INFO[a].stable ? 'stable' : 'not stable'}` }))}
      />
      <About>
        <p>
          No comparison sort can beat O(n log n) comparisons in the worst case: there are n! possible orders and each comparison at best halves them. Merge sort and heap sort meet that bound always; quicksort meets it on average and is usually fastest in practice because it works in place with good cache
          behaviour.
        </p>
        <p>
          Python’s <code>sorted()</code> and <code>list.sort()</code> use Timsort (with the Powersort merge policy since Python 3.11): a stable, adaptive merge sort that finds existing runs and uses insertion sort on short ones, so it is O(n) on already-sorted data.
        </p>
      </About>
    </LabRoot>
  );
}
