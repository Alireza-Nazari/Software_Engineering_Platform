/**
 * Union-find explorer: union, find and connected on a forest of parent pointers, with path
 * compression and union by rank switchable to see what each one buys. Owner: lab-ds.
 */
import { useId, useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { connected, createDSU, find, sets, union, type DSU } from '../../../lib/lab/union-find';
import { parseInteger, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { ArrowDefs, Edge, NodeCircle, layoutForest } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'union-find',
  title: 'Union-find (disjoint sets)',
  summary: 'Union sets and find their roots on a forest of parent pointers; switch path compression and union by rank on and off to compare the cost.',
  category: 'data-structures',
  stage: 2,
  lessons: ['s2/specialized-structures/union-find', 's2/data-structures-understand-implement-from-scratch-know-the-p/disjoint-set-union-find-with-path-compression-and-union-by-r'],
  tags: ['union-find', 'disjoint set', 'path compression', 'Kruskal'],
  height: 600,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  n: number;
  unions: [number, number][];
}

const DX = 46;
const DY = 60;
const R = 16;

function Forest({ d, marks, uid }: { d: DSU; marks: Record<string, Mark> }  & { uid: string }) {
  const roots = d.parent.map((p, i) => (p === i ? i : -1)).filter((i) => i >= 0);
  const kids = (i: number) => d.parent.map((p, j) => (p === i && j !== i ? j : -1)).filter((j) => j >= 0);
  const { pos, width, depth } = layoutForest(roots, kids);
  const pad = R + 8;
  const w = Math.max(240, (width - 1) * DX + pad * 2);
  const h = Math.max(1, depth - 1) * DY + pad * 2 + 12;
  const at = (i: number) => ({ x: pad + pos.get(i)!.x * DX, y: pad + 12 + pos.get(i)!.y * DY });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Sets: ${sets(d).map((s) => `{${s.join(', ')}}`).join(' ')}`}>
      <ArrowDefs id={uid} />
      {d.parent.map((p, i) => (p === i ? null : <Edge key={i} a={at(i)} b={at(p)} ra={R} rb={R + 2} arrow markerId={uid} mark={marks[i] === 'path' || marks[i] === 'new' ? (marks[i] === 'new' ? 'active' : 'path') : undefined} />))}
      {d.parent.map((p, i) => {
        const q = at(i);
        return <NodeCircle key={i} x={q.x} y={q.y} r={R} label={i} mark={marks[i]} title={p === i ? `root, rank ${d.rank[i]}` : `parent ${p}`} />;
      })}
      {roots.map((r) => (
        <text key={`rk${r}`} x={at(r).x} y={at(r).y - R - 7} className="lab-pointer-label">
          {d.byRank ? `r${d.rank[r]}` : 'root'}
        </text>
      ))}
    </svg>
  );
}

export default function UnionFindExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const start = useMemo(() => {
    let d = createDSU(Number(initial.n ?? 10));
    const us: [number, number][] = Array.isArray(initial.unions) ? (initial.unions as [number, number][]) : [[0, 1], [2, 3], [1, 3], [5, 6]];
    for (const [a, b] of us) if (a < d.parent.length && b < d.parent.length) d = union(d, a, b).frames.at(-1)!.state;
    d.hops = 0;
    return d;
  }, []);
  const trace = useTrace<DSU>(start, 'Each set is a tree; every element points to a parent, and the root names the set.', 'Arrows point from child to parent. Two elements are in the same set exactly when find() reaches the same root. Kruskal’s algorithm and connectivity queries rely on this.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const n = s.parent.length;
  const [a, setA] = useState('4');
  const [b, setB] = useState('0');
  const [err, setErr] = useState<string | null>(null);

  const two = () => {
    const ra = parseInteger(a, { min: 0, max: n - 1 });
    const rb = parseInteger(b, { min: 0, max: n - 1 });
    setErr(ra.error ?? rb.error ?? null);
    return ra.value !== undefined && rb.value !== undefined ? ([ra.value, rb.value] as const) : null;
  };
  const toggle = (k: 'compress' | 'byRank', on: boolean) => trace.reset(createDSU(n, k === 'compress' ? on : s.compress, k === 'byRank' ? on : s.byRank), `${k === 'compress' ? 'Path compression' : 'Union by rank'} ${on ? 'on' : 'off'}. Every element starts in its own set.`, 'Try the chain: union 0 1, union 1 2, union 2 3 … with both off, then find(0) and compare hops.');

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Operations">
          <Field label="a" value={a} onChange={setA} width="xs" inputMode="numeric" onEnter={() => {
            const p = two();
            if (p) trace.run(union(trace.committed, p[0], p[1]));
          }} />
          <Field label="b" value={b} onChange={setB} width="xs" inputMode="numeric" onEnter={() => {
            const p = two();
            if (p) trace.run(union(trace.committed, p[0], p[1]));
          }} />
          <button type="button" className="btn btn-primary btn-sm" onClick={() => {
            const p = two();
            if (p) trace.run(union(trace.committed, p[0], p[1]));
          }}>
            Union
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const p = two();
            if (p) trace.run(find(trace.committed, p[0]));
          }}>
            Find a
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const p = two();
            if (p) trace.run(connected(trace.committed, p[0], p[1]));
          }}>
            Connected?
          </button>
        </ToolGroup>
        <ToolGroup label="Optimizations">
          <label className="lab-check">
            <input type="checkbox" checked={s.compress} onChange={(e) => toggle('compress', e.target.checked)} />
            Path compression
          </label>
          <label className="lab-check">
            <input type="checkbox" checked={s.byRank} onChange={(e) => toggle('byRank', e.target.checked)} />
            Union by rank
          </label>
        </ToolGroup>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'elements', value: n },
          { label: 'sets', value: sets(s).length },
          { label: 'find hops', value: s.hops, hint: 'Parent pointers followed by all finds since the last reset' },
        ]}
      />
      <Canvas label="Disjoint-set forest" minHeight={240}>
        <Forest d={s} marks={marks} uid={uid} />
        <div className="lab-stack uf-arrays">
          <div className="lab-row">
            <span className="lab-row-label">parent</span>
            <ol className="lab-cells" aria-label={`parent array: ${s.parent.join(', ')}`}>
              {s.parent.map((p, i) => (
                <li key={i} className="lab-cell" data-mark={marks[i]}>
                  {p}
                  <span className="lab-cell-index" aria-hidden="true">
                    {i}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          {s.byRank && (
            <div className="lab-row">
              <span className="lab-row-label">rank</span>
              <ol className="lab-cells" aria-label={`rank array: ${s.rank.join(', ')}`}>
                {s.rank.map((r, i) => (
                  <li key={i} className="lab-cell" data-mark={s.parent[i] === i ? undefined : 'muted'}>
                    {r}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </Canvas>
      <Legend marks={['active', 'path', 'found', 'compare', 'new', 'removed']} labels={{ found: 'root', compare: 'attached root', new: 're-pointed' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'find / union, both optimizations', average: 'O(α(n))', worst: 'O(α(n)) amortized', note: 'α is the inverse Ackermann function: ≤ 4 in practice' },
          { op: 'union by rank only', average: 'O(log n)', worst: 'O(log n)', note: 'tree height stays logarithmic' },
          { op: 'path compression only', average: 'O(log n) amortized', worst: 'O(n) single op', note: 'early finds can be long' },
          { op: 'neither', average: 'O(n)', worst: 'O(n)', note: 'unions can build a chain' },
        ]}
      />
      <About>
        <p>
          Union-find answers one question fast: “are these two in the same group?” while groups keep merging. It never splits sets. Classic uses: Kruskal’s minimum spanning tree, counting connected components, detecting cycles in an undirected graph, and percolation.
        </p>
        <p>
          In Python it is two lists, <code>parent</code> and <code>rank</code>, and a dozen lines of code. Rank is an upper bound on height; with path compression it is no longer exact, which is fine.
        </p>
      </About>
    </LabRoot>
  );
}
