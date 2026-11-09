/**
 * Heap builder: push with sift-up, pop with sift-down and O(n) heapify, shown as a tree and as
 * the array that actually stores it. Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { createHeap, heapify, leftOf, pop, push, rightOf, type Heap, type HeapKind } from '../../../lib/lab/heap';
import { parseInteger, parseNumberList, randomInts, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { BinaryTreeSvg } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'heap',
  title: 'Heap builder',
  summary: 'Push, pop and heapify a min-heap or max-heap and watch sift-up and sift-down in the tree and in the array that stores it.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/heaps/binary-heaps', 's2/heaps/sift-up-and-sift-down', 's2/heaps/heapify', 's2/heaps/heapq-as-a-heap', 's2/heaps/priority-queues', 's1/collections/heapq', 's2/efficient-sorting/heap-sort'],
  tags: ['heap', 'priority queue', 'heapq', 'sift', 'heapify'],
  height: 640,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  kind: HeapKind;
  values: number[];
}

export default function HeapExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const kind0: HeapKind = initial.kind === 'max' ? 'max' : 'min';
  const start = useMemo(() => createHeap(kind0, Array.isArray(initial.values) ? initial.values.map(Number) : [8, 3, 10, 1, 6, 14, 4]), []);
  const trace = useTrace<Heap>(start, `A ${kind0}-heap: every parent is ${kind0 === 'min' ? '≤' : '≥'} its children.`, 'The tree is complete, so it lives in a plain array: the children of index i are at 2i + 1 and 2i + 2, its parent at (i − 1) // 2. Python’s heapq works exactly like this on a list.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [value, setValue] = useState('2');
  const [list, setList] = useState('9, 4, 7, 1, 8, 2, 6, 3');
  const [err, setErr] = useState<string | null>(null);
  const kind = trace.committed.kind;

  const doPush = () => {
    const r = parseInteger(value, { min: -99, max: 999 });
    setErr(r.error ?? null);
    if (r.value === undefined) return;
    trace.run(push(trace.committed, r.value));
    setValue(String((r.value * 5 + 3) % 30));
  };
  const doHeapify = (vals?: number[]) => {
    let v = vals;
    if (!v) {
      const r = parseNumberList(list, { min: -99, max: 999, limit: 31 });
      if (r.error) return setErr(r.error);
      v = r.values;
    }
    setErr(null);
    setList(v.join(', '));
    trace.run(heapify(kind, v));
  };

  const n = s.a.length;
  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Heap operations">
          <Field label="Value" value={value} onChange={setValue} onEnter={doPush} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={doPush}>
            Push
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(pop(trace.committed))}>
            Pop {kind}
          </button>
        </ToolGroup>
        <Segmented
          label="Order"
          value={kind}
          options={[
            { value: 'min', label: 'Min-heap' },
            { value: 'max', label: 'Max-heap' },
          ]}
          onChange={(k) => trace.run(heapify(k, trace.committed.a))}
        />
      </Toolbar>
      <Toolbar label="Heapify">
        <Field label="Heapify a list" value={list} onChange={setList} onEnter={() => doHeapify()} width="lg" />
        <ToolGroup>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => doHeapify()}>
            Heapify
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => doHeapify(randomInts(10, 1, 50))}>
            Random
          </button>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'size', value: n },
          { label: 'height', value: n ? Math.floor(Math.log2(n)) + 1 : 0 },
          { label: kind === 'min' ? 'min' : 'max', value: n ? s.a[0] : '—' },
          { label: 'last popped', value: s.out ?? '—' },
        ]}
      />
      <Canvas label="Heap as a tree and as an array" minHeight={300}>
        {n === 0 ? (
          <p className="lab-empty">Empty heap. Push a value or heapify a list.</p>
        ) : (
          <div className="lab-stack">
            <BinaryTreeSvg<number>
              root={0}
              left={(i) => (leftOf(i) < n ? leftOf(i) : null)}
              right={(i) => (rightOf(i) < n ? rightOf(i) : null)}
              label={(i) => s.a[i]}
              mark={(i) => marks[i]}
              sub={(i) => i}
              ariaLabel={`${kind}-heap array: ${s.a.join(', ')}`}
              dx={40}
            />
            <div className="lab-row">
              <span className="lab-row-label">list</span>
              <ol className="lab-cells" aria-hidden="true">
                {s.a.map((v, i) => (
                  <li key={i} className="lab-cell" data-mark={marks[i]}>
                    {v}
                    <span className="lab-cell-index">{i}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Canvas>
      <Legend marks={['active', 'compare', 'new', 'found', 'removed', 'pivot']} labels={{ pivot: 'node being sifted', found: 'in place' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'peek (heap[0])', average: 'O(1)', worst: 'O(1)', note: 'the root is the min (or max)' },
          { op: 'push (heappush)', average: 'O(1)', worst: 'O(log n)', note: 'sift up at most the height; random inserts average O(1) swaps' },
          { op: 'pop (heappop)', average: 'O(log n)', worst: 'O(log n)', note: 'sift down from the root' },
          { op: 'heapify', average: 'O(n)', worst: 'O(n)', note: 'bottom-up: most nodes are near the leaves' },
          { op: 'search arbitrary value', average: 'O(n)', worst: 'O(n)', note: 'a heap is only partially ordered' },
        ]}
      />
      <About>
        <p>
          A heap is <strong>partially</strong> ordered: each parent beats its children, but siblings and cousins are in no particular order. That is just enough to find the minimum in O(1) and keep it cheap to maintain, which is exactly what a priority queue needs (schedulers, Dijkstra, merging sorted
          streams).
        </p>
        <p>
          Python’s <code>heapq</code> is a min-heap on a plain list. For a max-heap, push negated keys, or push <code>(priority, counter, item)</code> tuples to break ties.
        </p>
      </About>
    </LabRoot>
  );
}
