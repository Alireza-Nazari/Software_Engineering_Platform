/**
 * Hash table explorer: separate chaining or linear probing, collisions, tombstones, load factor
 * and resizing with rehashing. Owner: lab-ds.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { TOMB, createTable, hashOf, insert, keys, load, remove, search, type HashTable, type Strategy } from '../../../lib/lab/hash-table';
import { parseInteger, randomInts, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Segmented, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'hash-table',
  title: 'Hash table: collisions and resizing',
  summary: 'Insert, look up and delete keys with chaining or linear probing; watch collisions, tombstones, the load factor and a full rehash.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/hash-tables/hash-functions', 's2/hash-tables/collisions', 's2/hash-tables/chaining-vs-open-addressing', 's2/hash-tables/load-factor-and-resizing', 's2/hash-tables/cpython-dict-internals', 's2/hash-tables/sets-as-hash-tables'],
  tags: ['hash table', 'dict', 'set', 'collisions', 'load factor', 'open addressing'],
  height: 620,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  strategy: Strategy;
  buckets: number;
  keys: number[];
}

export default function HashTableExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const strat0: Strategy = initial.strategy === 'probing' ? 'probing' : 'chaining';
  const start = useMemo(() => createTable(strat0, Math.min(31, Math.max(3, Number(initial.buckets ?? 7))), Array.isArray(initial.keys) ? initial.keys.map(Number) : [10, 24, 5, 15]), []);
  const trace = useTrace<HashTable>(start, 'Each key goes to bucket hash(key) mod m.', 'Keys 10, 24, 5 and 15 are stored in m = 7 buckets. 10 and 24 both land in bucket 3: a collision. Insert 31 (also bucket 3) to lengthen it, or keep inserting to trigger a resize.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const [value, setValue] = useState('31');
  const [err, setErr] = useState<string | null>(null);

  const key = () => {
    const r = parseInteger(value, { min: 0, max: 9999 });
    setErr(r.error ?? null);
    return r.value;
  };
  const doInsert = () => {
    const k = key();
    if (k === undefined) return;
    trace.run(insert(trace.committed, k));
    setValue(String((k + 7 * (trace.committed.m)) % 100));
  };
  const setStrategy = (st: Strategy) => trace.reset(createTable(st, 7, [10, 24, 5, 15], trace.committed.autoResize), st === 'chaining' ? 'Separate chaining: each bucket holds a small list of keys.' : 'Open addressing with linear probing: one key per slot, collisions move to the next free slot.', st === 'probing' ? 'CPython dicts and sets use open addressing (with a perturbed probe sequence rather than +1) and resize at 2/3 full.' : 'Java’s HashMap uses chaining. The load factor can exceed 1, but long chains make lookups slower.');

  const lf = load(s);
  const threshold = s.maxLoad;

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Key operations">
          <Field label="Key (integer)" value={value} onChange={setValue} onEnter={doInsert} width="sm" inputMode="numeric" />
          <button type="button" className="btn btn-primary btn-sm" onClick={doInsert}>
            Insert
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const k = key();
            if (k !== undefined) trace.run(search(trace.committed, k));
          }}>
            Look up
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const k = key();
            if (k !== undefined) trace.run(remove(trace.committed, k));
          }}>
            Delete
          </button>
        </ToolGroup>
        <Segmented
          label="Collision strategy"
          value={trace.committed.strategy}
          options={[
            { value: 'chaining', label: 'Chaining' },
            { value: 'probing', label: 'Linear probing' },
          ]}
          onChange={setStrategy}
        />
        <ToolGroup>
          <label className="lab-check">
            <input type="checkbox" checked={trace.committed.autoResize} onChange={(e) => trace.reset({ ...trace.committed, autoResize: e.target.checked }, e.target.checked ? 'Automatic resizing on.' : 'Automatic resizing off: watch performance degrade as the table fills.')} />
            Auto-resize
          </label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createTable(trace.committed.strategy, 7, randomInts(5, 0, 99), trace.committed.autoResize), 'Random keys inserted.')}>
            Random
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createTable(trace.committed.strategy, 7, [], trace.committed.autoResize), 'Empty table with 7 buckets.')}>
            Clear
          </button>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'keys', value: s.size },
          { label: 'buckets m', value: s.m },
          { label: 'load factor', value: `${lf.toFixed(2)} / ${threshold.toFixed(2)}`, hint: 'size / m, and the threshold that triggers a resize' },
          ...(s.strategy === 'probing' ? [{ label: 'tombstones', value: s.tombs }] : [{ label: 'longest chain', value: Math.max(0, ...s.chains.map((c) => c.length)) }]),
          { label: 'resizes', value: s.resizes },
        ]}
      />
      <div className="ht-meter" aria-hidden="true">
        <span style={{ '--v': `${Math.min(100, (lf / Math.max(threshold, 1)) * 100)}%` } as CSSProperties} data-over={lf > threshold ? 'true' : undefined} />
      </div>
      <Canvas label="Hash table buckets" minHeight={200}>
        {s.strategy === 'chaining' ? (
          <ol className="ht-buckets" aria-label={`${s.m} buckets`}>
            {s.chains.map((chain, b) => (
              <li key={b} className="ht-bucket">
                <span className="lab-cell ht-index" data-mark={marks[`b:${b}`]}>
                  {b}
                </span>
                <span className="ht-arrow" aria-hidden="true">
                  {chain.length ? '→' : ''}
                </span>
                <ol className="lab-cells lab-cells-gap" aria-label={`bucket ${b}: ${chain.join(', ') || 'empty'}`}>
                  {chain.map((k, j) => (
                    <li key={`${k}`} className="lab-cell ht-entry" data-mark={marks[`e:${b}:${j}`]}>
                      {k}
                    </li>
                  ))}
                  {chain.length === 0 && <li className="ht-none">empty</li>}
                </ol>
              </li>
            ))}
          </ol>
        ) : (
          <ol className="lab-cells lab-cells-gap ht-slots" aria-label={`${s.m} slots: ${s.slots.map((x) => (x === null ? 'empty' : x === TOMB ? 'tombstone' : x)).join(', ')}`}>
            {s.slots.map((x, j) => (
              <li key={j} className="lab-cell" data-mark={marks[`b:${j}`]} data-empty={x === null ? 'true' : undefined}>
                {x === null ? '' : x === TOMB ? <span className="ht-tomb">del</span> : x}
                <span className="lab-cell-index" aria-hidden="true">
                  {j}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Canvas>
      <p className="hint ht-formula">
        Keys: <span className="font-mono">{keys(s).map((k) => `${k}→${hashOf(k, s.m)}`).join('  ') || 'none'}</span>
      </p>
      <Legend marks={['active', 'compare', 'new', 'found', 'removed', ...(s.strategy === 'probing' ? (['visited'] as Mark[]) : [])]} labels={{ active: 'home bucket', compare: 'collision / probe', visited: 'tombstone' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'insert', average: 'O(1)', worst: 'O(n)', note: 'worst case: every key collides; resizes are amortized' },
          { op: 'lookup / in', average: 'O(1)', worst: 'O(n)', note: 'expected chain / probe length depends on load factor' },
          { op: 'delete', average: 'O(1)', worst: 'O(n)', note: 'probing leaves a tombstone' },
          { op: 'resize (rehash)', average: 'O(n)', worst: 'O(n)', note: 'every key moves to hash mod new m' },
          { op: 'iterate', average: 'O(n + m)', worst: 'O(n + m)', note: 'visits every bucket' },
        ]}
      />
      <About>
        <p>
          A hash function turns a key into an integer; <code>mod m</code> turns that into a bucket. Equal keys must have equal hashes (the <code>__eq__</code>/<code>__hash__</code> contract), which is why mutable lists cannot be dict keys. Collisions are unavoidable, so a table either chains them or probes
          for another slot.
        </p>
        <p>
          The <strong>load factor</strong> (keys / buckets) controls speed. Keep it bounded by growing the table geometrically and every operation is O(1) on average. Real hash functions scramble bits; this explorer uses <code>k mod m</code> so you can predict every step.
        </p>
      </About>
    </LabRoot>
  );
}
