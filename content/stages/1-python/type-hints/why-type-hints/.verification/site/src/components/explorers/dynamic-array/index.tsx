/**
 * Dynamic array explorer: append, pop, insert and delete by index, and watch capacity grow
 * (and shrink) with every copied element shown. Owner: lab-ds.
 */
import { useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { GROWTH_LABEL, append, createArray, getAt, insertAt, pop, removeAt, type DynArray, type Growth } from '../../../lib/lab/dynamic-array';
import { parseInteger, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'dynamic-array',
  title: 'Dynamic array resizing',
  summary: 'Append, insert and delete in a list-like array and watch capacity double, every copy counted, to see why append is amortized O(1).',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/arrays-and-strings/dynamic-arrays', 's2/analysis/amortized-analysis', 's2/arrays-and-strings/static-arrays', 's1/collections/array-module'],
  tags: ['array', 'list', 'amortized', 'resizing', 'capacity'],
  height: 560,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  capacity: number;
  growth: Growth;
  items: number[];
}

function Row({ label, slots, prefix, marks, len }: { label: string; slots: (number | null)[]; prefix: 'a' | 'b'; marks: Record<string, Mark>; len: number }) {
  return (
    <div className="lab-row">
      <span className="lab-row-label">{label}</span>
      <ol className="lab-cells" aria-label={`${label}: ${slots.filter((v) => v !== null).length} of ${slots.length} slots filled`}>
        {slots.map((v, i) => (
          <li key={i} className="lab-cell" data-mark={marks[`${prefix}:${i}`]} data-empty={v === null || i >= len ? 'true' : undefined}>
            {v ?? ''}
            <span className="lab-cell-index" aria-hidden="true">
              {i}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function DynamicArrayExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const start = useMemo(
    () => createArray(Number(initial.capacity ?? 4), (initial.growth as Growth) ?? 'double', Array.isArray(initial.items) ? initial.items.map(Number).filter(Number.isFinite).slice(0, 16) : [3, 8]),
    [],
  );
  const trace = useTrace<DynArray>(start, 'A list stores references in one contiguous block with spare room at the end.', 'Length counts the items in use; capacity counts the slots allocated. Append until the block is full to see a resize.');
  const s = trace.frame.state;
  const marks = trace.frame.marks ?? {};
  const [value, setValue] = useState('5');
  const [index, setIndex] = useState('0');
  const [err, setErr] = useState<string | null>(null);

  const num = (text: string, min = -99, max = 999) => {
    const r = parseInteger(text, { min, max });
    setErr(r.error ?? null);
    return r.value;
  };
  const doAppend = () => {
    const v = num(value);
    if (v === undefined) return;
    trace.run(append(trace.committed, v));
    setValue(String((v + 7) % 100));
  };
  const doInsert = () => {
    const v = num(value);
    const i = num(index, 0, 63);
    if (v === undefined || i === undefined) return;
    trace.run(insertAt(trace.committed, i, v));
  };
  const doDelete = () => {
    const i = num(index, 0, 63);
    if (i !== undefined) trace.run(removeAt(trace.committed, i));
  };
  const doGet = () => {
    const i = num(index, 0, 63);
    if (i !== undefined) trace.run(getAt(trace.committed, i));
  };
  const setGrowth = (g: Growth) => trace.reset({ ...trace.committed, growth: g }, `Growth policy: ${GROWTH_LABEL[g]}.`, g === 'cpython' ? 'CPython over-allocates about 12.5% plus a small constant (Objects/listobject.c). Growth by any constant factor keeps append amortized O(1); a smaller factor wastes less memory but resizes more often.' : 'Any constant growth factor above 1 keeps append amortized O(1).');

  const slots: (number | null)[] = Array.from({ length: s.cap }, (_, i) => (i < s.items.length ? s.items[i]! : null));
  const amort = s.appends ? ((s.copies + s.writes) / s.appends).toFixed(2) : '—';

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Value operations">
          <Field label="Value" value={value} onChange={setValue} onEnter={doAppend} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={doAppend}>
            Append
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(pop(trace.committed))}>
            Pop
          </button>
        </ToolGroup>
        <ToolGroup label="Index operations">
          <Field label="Index" value={index} onChange={setIndex} onEnter={doGet} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={doInsert}>
            Insert
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={doDelete}>
            Delete
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={doGet}>
            Get
          </button>
        </ToolGroup>
        <ToolGroup>
          <Segmented
            label="Growth"
            value={trace.committed.growth}
            options={[
              { value: 'double', label: '×2' },
              { value: 'half', label: '×1.5' },
              { value: 'cpython', label: 'CPython', title: 'new = (n + n/8 + 6) rounded down to a multiple of 4' },
            ]}
            onChange={setGrowth}
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createArray(4, trace.committed.growth), 'Reset to an empty list with capacity 4.')}>
            Reset
          </button>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'len', value: s.items.length },
          { label: 'capacity', value: s.cap },
          { label: 'load', value: `${Math.round((s.items.length / s.cap) * 100)}%` },
          { label: 'copies', value: s.copies, hint: 'Elements moved by resizes so far' },
          { label: 'work / append', value: amort, hint: '(copies + writes) / appends: stays below 3 with doubling' },
        ]}
      />
      <Canvas label="Array memory" minHeight={150}>
        <div className="lab-stack">
          <Row label="array" slots={slots} prefix="a" marks={marks} len={s.items.length} />
          {s.next && <Row label="new" slots={s.next} prefix="b" marks={marks} len={s.next.length} />}
        </div>
      </Canvas>
      <Legend marks={['active', 'compare', 'new', 'removed', 'found']} labels={{ compare: 'must move', active: 'moving' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'a[i], a[i] = x', average: 'O(1)', worst: 'O(1)', note: 'address = base + i × size' },
          { op: 'append(x)', average: 'O(1) amortized', worst: 'O(n)', note: 'a resize copies all n elements, but rarely' },
          { op: 'pop()', average: 'O(1)', worst: 'O(1)', note: 'nothing shifts (shrinking is amortized away too)' },
          { op: 'insert(i, x)', average: 'O(n)', worst: 'O(n)', note: 'n - i elements shift right' },
          { op: 'del a[i], pop(i)', average: 'O(n)', worst: 'O(n)', note: 'n - i - 1 elements shift left' },
          { op: 'x in a', average: 'O(n)', worst: 'O(n)', note: 'linear scan' },
        ]}
      />
      <About>
        <p>
          A Python <code>list</code> is a dynamic array of references. When it is full, append allocates a bigger block and copies every reference across. Because the capacity grows by a constant <strong>factor</strong>, the copies add up to at most a constant times the number of appends: the cost of each resize is spread
          (amortized) over the cheap appends that came before it.
        </p>
        <p>Try it: with ×2 growth, append 16 values and watch <code>work / append</code> stay below 3. Then delete from index 0 to see why removing from the front of a list is O(n); <code>collections.deque</code> exists for that.</p>
      </About>
    </LabRoot>
  );
}
