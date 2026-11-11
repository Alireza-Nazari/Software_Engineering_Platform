/**
 * Stacks, queues and deques: push/pop at either end of a circular buffer, with the logical
 * view (top / front / back) beside the physical ring and its head and tail indices.
 * Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { createRing, peek, popBack, popFront, pushBack, pushFront, tailIndex, type Ring, type SQMode } from '../../../lib/lab/stack-queue';
import { parseInteger, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'stack-queue',
  title: 'Stacks, queues and deques',
  summary: 'Push and pop at the top, enqueue at the back and dequeue at the front, and see how a circular buffer makes every operation O(1).',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/stacks-and-queues/stacks', 's2/stacks-and-queues/queues', 's2/stacks-and-queues/deques', 's2/stacks-and-queues/circular-buffers', 's2/stacks-and-queues/collections-deque-in-depth'],
  tags: ['stack', 'queue', 'deque', 'LIFO', 'FIFO', 'ring buffer'],
  height: 560,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  mode: SQMode;
  items: number[];
}

const INTRO: Record<SQMode, [string, string]> = {
  stack: ['A stack: last in, first out.', 'Push adds on top, pop removes from the top. Function calls, undo and depth-first search all use one. In Python a list is a fine stack: append() and pop() are O(1).'],
  queue: ['A queue: first in, first out.', 'Enqueue at the back, dequeue at the front. Implemented on a ring buffer so dequeue moves an index instead of shifting elements. In Python use collections.deque, not list.pop(0).'],
  deque: ['A deque: a double-ended queue.', 'Add or remove at both ends in O(1). collections.deque is a doubly linked list of fixed-size blocks; this explorer shows the simpler single-ring version.'],
};

export default function StackQueueExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const startMode: SQMode = initial.mode === 'queue' || initial.mode === 'deque' ? initial.mode : 'stack';
  const start = useMemo(() => createRing(startMode, 8, Array.isArray(initial.items) ? initial.items.map(Number).slice(0, 8) : [4, 9, 2]), []);
  const trace = useTrace<Ring>(start, INTRO[startMode][0], INTRO[startMode][1]);
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [value, setValue] = useState('7');
  const [err, setErr] = useState<string | null>(null);
  const mode = trace.committed.mode;

  const val = () => {
    const r = parseInteger(value, { min: -99, max: 999 });
    setErr(r.error ?? null);
    if (r.value !== undefined) setValue(String((r.value * 3 + 1) % 50));
    return r.value;
  };
  const withVal = (f: (r: Ring, v: number) => ReturnType<typeof pushBack>) => () => {
    const v = val();
    if (v !== undefined) trace.run(f(trace.committed, v));
  };
  const setMode = (m: SQMode) => {
    setErr(null);
    trace.reset(createRing(m, 8, [4, 9, 2]), INTRO[m][0], INTRO[m][1]);
  };

  const cap = s.buf.length;
  const logical = Array.from({ length: s.size }, (_, i) => (s.head + i) % cap);
  const tail = tailIndex(s);
  const topIdx = s.size ? (s.head + s.size - 1) % cap : -1;

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <Segmented
          label="Structure"
          value={mode}
          options={[
            { value: 'stack', label: 'Stack' },
            { value: 'queue', label: 'Queue' },
            { value: 'deque', label: 'Deque' },
          ]}
          onChange={setMode}
        />
        <ToolGroup label="Operations">
          <Field label="Value" value={value} onChange={setValue} onEnter={withVal(pushBack)} width="xs" inputMode="numeric" />
          {mode === 'stack' && (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={withVal(pushBack)}>
                Push
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(popBack(trace.committed))}>
                Pop
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.run(peek(trace.committed, 'back'))}>
                Peek
              </button>
            </>
          )}
          {mode === 'queue' && (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={withVal(pushBack)}>
                Enqueue
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(popFront(trace.committed))}>
                Dequeue
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.run(peek(trace.committed, 'front'))}>
                Peek
              </button>
            </>
          )}
          {mode === 'deque' && (
            <>
              <button type="button" className="btn btn-primary btn-sm" onClick={withVal(pushBack)}>
                append
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={withVal(pushFront)}>
                appendleft
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(popBack(trace.committed))}>
                pop
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(popFront(trace.committed))}>
                popleft
              </button>
            </>
          )}
        </ToolGroup>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createRing(mode, 8), `Empty ${mode}.`)}>
          Clear
        </button>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'size', value: s.size },
          { label: 'capacity', value: cap },
          { label: 'head', value: s.head, hint: 'Buffer index of the front (or bottom)' },
          { label: 'tail', value: tail, hint: 'Buffer index where the next back insert goes' },
        ]}
      />
      <Canvas label={`${mode} contents`} minHeight={190}>
        <div className="lab-stack">
          {mode === 'stack' ? (
            <div className="lab-row">
              <span className="lab-row-label">top</span>
              <ol className="lab-cells lab-cells-gap sq-vertical" aria-label={`Stack from top: ${[...logical].reverse().map((i) => s.buf[i]).join(', ') || 'empty'}`}>
                {[...logical].reverse().map((bi, k) => (
                  <li key={bi} className="lab-cell sq-plate" data-mark={marks[bi]}>
                    {s.buf[bi]}
                    {k === 0 && <span className="sq-tag">top</span>}
                  </li>
                ))}
                {s.size === 0 && <li className="lab-empty">empty</li>}
              </ol>
            </div>
          ) : (
            <div className="lab-row">
              <span className="lab-row-label">front</span>
              <ol className="lab-cells lab-cells-gap" aria-label={`Front to back: ${logical.map((i) => s.buf[i]).join(', ') || 'empty'}`}>
                {logical.map((bi) => (
                  <li key={bi} className="lab-cell" data-mark={marks[bi]}>
                    {s.buf[bi]}
                  </li>
                ))}
                {s.size === 0 && <li className="lab-empty">empty</li>}
              </ol>
              <span className="lab-row-label sq-left">back</span>
            </div>
          )}
          <div className="lab-row">
            <span className="lab-row-label">ring</span>
            <ol className="lab-cells" aria-label={`Physical buffer of ${cap} slots, head at ${s.head}`}>
              {s.buf.map((v, i) => (
                <li key={i} className="lab-cell" data-mark={marks[i]} data-empty={v === null ? 'true' : undefined}>
                  {v ?? ''}
                  <span className="lab-cell-index" aria-hidden="true">
                    {i}
                  </span>
                  {(i === s.head || i === (mode === 'stack' ? topIdx : tail)) && (
                    <span className="lab-cell-ptr" aria-hidden="true">
                      {[i === s.head ? (mode === 'stack' ? 'bottom' : 'head') : '', i === (mode === 'stack' ? topIdx : tail) ? (mode === 'stack' ? 'top' : 'tail') : ''].filter(Boolean).join('/')}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Canvas>
      <Legend marks={['active', 'new', 'removed', 'found']} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'push / pop (top)', average: 'O(1)', worst: 'O(1)*', note: '*O(n) when the buffer must grow; amortized O(1)' },
          { op: 'enqueue (back)', average: 'O(1)', worst: 'O(1)*', note: 'write at the tail index' },
          { op: 'dequeue (front)', average: 'O(1)', worst: 'O(1)', note: 'advance the head index; nothing shifts' },
          { op: 'peek', average: 'O(1)', worst: 'O(1)', note: 'read one slot' },
          { op: 'search / index middle', average: 'O(n)', worst: 'O(n)', note: 'not what these structures are for' },
        ]}
      />
      <About>
        <p>
          Stack, queue and deque are <strong>abstract data types</strong>: they promise operations, not a layout. The same circular buffer can serve all three. The head index marks the front; the tail is <code>(head + size) mod capacity</code>. When an index runs off the end it wraps to 0, so dequeuing never shifts
          elements.
        </p>
        <p>
          In Python: a <code>list</code> is a good stack, <code>collections.deque</code> is the queue and deque, and <code>queue.Queue</code> adds locking for threads.
        </p>
      </About>
    </LabRoot>
  );
}
