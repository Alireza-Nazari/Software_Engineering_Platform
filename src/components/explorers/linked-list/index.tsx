/**
 * Linked list explorer: singly or doubly linked, insert at head/tail/index, remove, search
 * and reverse, with node boxes, next/prev arrows and the traversal pointer. Owner: lab-ds.
 */
import { useId, useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { LL_MAX, createList, insertAt, order, removeValue, restFrom, reverse, search, values, type LinkedList } from '../../../lib/lab/linked-list';
import { parseInteger, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { ArrowDefs } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'linked-list',
  title: 'Linked lists',
  summary: 'Insert, remove, search and reverse in a singly or doubly linked list and watch every pointer change, in the right order.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/linked-lists/singly-linked-lists', 's2/linked-lists/doubly-linked-lists', 's2/linked-lists/sentinel-nodes', 's2/linked-lists/when-linked-lists-win'],
  tags: ['linked list', 'pointers', 'nodes', 'reverse'],
  height: 560,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  values: number[];
  doubly: boolean;
}

const W = 64; // node width: value 40 + next 24
const H = 34;
const STEP = 100;
const PAD = 28;

function Chain({ ids, l, marks, y, markerId, label, cur }: { ids: number[]; l: LinkedList; marks: Record<string, Mark>; y: number; markerId: string; label?: string; cur?: number | string }) {
  return (
    <g>
      {label && (
        <text x={PAD - 8} y={y - H / 2 - 12} className="lab-null" textAnchor="start">
          {label}
        </text>
      )}
      {ids.map((id, i) => {
        const n = l.nodes[id]!;
        const x = PAD + i * STEP;
        const mark = marks[id];
        const last = i === ids.length - 1;
        const tags = [id === l.head && !label ? 'head' : '', id === l.tail && !label ? 'tail' : '', cur === id ? 'cur' : ''].filter(Boolean);
        return (
          <g key={id}>
            {tags.length > 0 && (
              <text x={x + W / 2} y={y - H / 2 - 10} className="lab-pointer-label">
                {tags.join(' · ')}
              </text>
            )}
            <g className="lab-node" data-mark={mark}>
              <rect x={x} y={y - H / 2} width={W} height={H} rx={5} />
              <line x1={x + 40} y1={y - H / 2} x2={x + 40} y2={y + H / 2} className="lab-edge" />
              <text x={x + 20} y={y}>
                {n.v}
              </text>
              <circle cx={x + 52} cy={y} r={3} className="ll-dot" />
            </g>
            {!last ? (
              <line className="lab-edge" x1={x + 52} y1={y} x2={x + STEP - 3} y2={y} markerEnd={`url(#${markerId}-arrow)`} data-mark={mark === 'active' || mark === 'compare' ? 'active' : undefined} />
            ) : (
              <text x={x + W + 22} y={y} className="lab-null" dominantBaseline="central">
                None
              </text>
            )}
            {l.doubly && i > 0 && <line className="lab-edge ll-prev" x1={x + 8} y1={y + H / 2 - 4} x2={x - STEP + W - 4} y2={y + H / 2 - 4} markerEnd={`url(#${markerId}-arrow)`} />}
          </g>
        );
      })}
    </g>
  );
}

export default function LinkedListExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const start = useMemo(() => createList(Array.isArray(initial.values) ? initial.values.map(Number) : [12, 7, 30, 4], Boolean(initial.doubly)), []);
  const trace = useTrace<LinkedList>(start, 'Each node holds a value and a reference to the next node.', 'Nodes live anywhere in memory; only the pointers give the list its order. head is the only way in.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const cur = trace.frame.pointers?.cur;
  const [value, setValue] = useState('9');
  const [index, setIndex] = useState('1');
  const [err, setErr] = useState<string | null>(null);

  const num = (t: string, min = -99, max = 999) => {
    const r = parseInteger(t, { min, max });
    setErr(r.error ?? null);
    return r.value;
  };
  const ins = (where: 'head' | 'tail' | 'index') => {
    const v = num(value);
    if (v === undefined) return;
    let i = 0;
    if (where === 'tail') i = trace.committed.size;
    if (where === 'index') {
      const k = num(index, 0, LL_MAX);
      if (k === undefined) return;
      i = k;
    }
    trace.run(insertAt(trace.committed, i, v));
    setValue(String((v * 7 + 3) % 60));
  };

  const ids = order(s);
  const restIds = typeof cur === 'number' && !ids.includes(cur) ? restFrom(s, cur) : [];
  const floatRow = s.float;
  const cols = Math.max(ids.length, restIds.length, (floatRow?.at ?? 0) + 1, 1);
  const width = PAD * 2 + (cols - 1) * STEP + W + 50;
  const chainY = 76;
  const hasBelow = restIds.length > 0 || floatRow?.row === 'below';
  const height = hasBelow ? 220 : 130;
  const fl = floatRow ? s.nodes[floatRow.id] : undefined;
  const fx = floatRow ? Math.max(4, PAD + floatRow.at * STEP - (floatRow.row === 'above' ? STEP / 2 - 8 : 0)) : 0;
  const fy = floatRow?.row === 'above' ? 4 : 160;

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Insert">
          <Field label="Value" value={value} onChange={setValue} onEnter={() => ins('tail')} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => ins('head')}>
            Push front
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ins('tail')}>
            Push back
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const v = num(value);
            if (v !== undefined) trace.run(removeValue(trace.committed, v));
          }}>
            Remove
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
            const v = num(value);
            if (v !== undefined) trace.run(search(trace.committed, v));
          }}>
            Search
          </button>
        </ToolGroup>
        <ToolGroup label="By position">
          <Field label="Index" value={index} onChange={setIndex} onEnter={() => ins('index')} width="xs" inputMode="numeric" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => ins('index')}>
            Insert at
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.run(reverse(trace.committed))}>
            Reverse
          </button>
        </ToolGroup>
        <Segmented
          label="Links"
          value={trace.committed.doubly ? 'doubly' : 'singly'}
          options={[
            { value: 'singly', label: 'Singly' },
            { value: 'doubly', label: 'Doubly' },
          ]}
          onChange={(v) => trace.reset(createList(values(trace.committed), v === 'doubly'), v === 'doubly' ? 'Doubly linked: every node also points back to its predecessor.' : 'Singly linked: each node points only forward.', v === 'doubly' ? 'One extra pointer per node buys O(1) removal of a known node and backward traversal. collections.deque uses doubly linked blocks.' : undefined)}
        />
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'size', value: s.size },
          { label: 'pointers / node', value: s.doubly ? 2 : 1 },
          { label: 'values', value: values(s).join(' → ') || 'empty' },
        ]}
      />
      <Canvas label="Linked list nodes" minHeight={height + 30}>
        {ids.length === 0 && !fl ? (
          <p className="lab-empty">head = None. The list is empty; push a value.</p>
        ) : (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Linked list: ${values(s).join(', ') || 'empty'}`}>
            <ArrowDefs id={uid} />
            <Chain ids={ids} l={s} marks={marks} y={chainY} markerId={uid} cur={cur} />
            {restIds.length > 0 && <Chain ids={restIds} l={s} marks={marks} y={170} markerId={uid} label="rest (reachable from cur)" cur={cur} />}
            {fl && floatRow && (
              <g className="lab-node" data-mark={marks[floatRow.id] ?? (floatRow.row === 'above' ? 'new' : 'removed')}>
                <rect x={fx} y={fy} width={W} height={H} rx={5} />
                <text x={fx + 20} y={fy + H / 2}>
                  {fl.v}
                </text>
              </g>
            )}
          </svg>
        )}
      </Canvas>
      <Legend marks={['active', 'compare', 'visited', 'new', 'removed', 'found', 'sorted']} labels={{ sorted: 'reversed' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'push front', average: 'O(1)', worst: 'O(1)', note: 'two pointer writes' },
          { op: 'push back (with tail)', average: 'O(1)', worst: 'O(1)', note: 'the tail pointer avoids a walk' },
          { op: 'access / insert at i', average: 'O(n)', worst: 'O(n)', note: 'walk i pointers first' },
          { op: 'search / remove value', average: 'O(n)', worst: 'O(n)', note: 'linear scan for the value' },
          { op: 'remove known node (doubly)', average: 'O(1)', worst: 'O(1)', note: 'prev pointer gives the predecessor' },
        ]}
      />
      <About>
        <p>
          A linked list trades O(1) indexing for O(1) insertion and removal <em>at a position you already hold</em>. Each node is a separate allocation, so the CPU cache helps far less than with an array: in practice Python’s <code>list</code> wins for most workloads, and <code>collections.deque</code> covers fast
          operations at both ends.
        </p>
        <p>
          Watch the order of pointer writes during insert: link the new node to the rest of the chain <strong>before</strong> redirecting the predecessor, or the rest of the list is lost.
        </p>
      </About>
    </LabRoot>
  );
}
