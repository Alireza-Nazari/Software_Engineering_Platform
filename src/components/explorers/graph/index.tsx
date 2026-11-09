/**
 * Graph editor and traversal explorer: build a graph (directed or not, weighted or not), then
 * run BFS, DFS or Dijkstra step by step with the queue / stack / priority queue, distances and
 * adjacency list shown. Owner: lab-ds.
 */
import { useId, useMemo, useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import { addEdge, addVertex, bfs, createGraph, dfs, dijkstra, edgeKey, neighbours, removeEdge, removeVertex, type Graph } from '../../../lib/lab/graph';
import { parseInteger, type Mark } from '../../../lib/lab/trace';
import { useTrace } from '../../../lib/lab/useTrace';
import { ArrowDefs, NodeCircle, circleLayout, trim } from '../../../lib/lab/svg';
import { About, Canvas, Complexity, ErrorText, Field, History, KeyboardHint, LabRoot, Legend, Narration, Stats, ToolGroup, Toolbar, TraceControls } from '../../../lib/lab/ui';

export const meta: ExplorerMeta = {
  id: 'graph',
  title: 'Graph editor: BFS, DFS and Dijkstra',
  summary: 'Add and remove vertices and edges, then run breadth-first search, depth-first search or Dijkstra one step at a time with the frontier and distances visible.',
  category: 'algorithms',
  stage: 2,
  lessons: ['s2/graphs/graph-representations', 's2/graph-traversal/breadth-first-search', 's2/graph-traversal/depth-first-search', 's2/shortest-paths-and-spanning-trees/bfs-shortest-paths', 's2/algorithms/graphs-part-1', 's2/algorithms/graphs-part-2'],
  tags: ['graph', 'BFS', 'DFS', 'Dijkstra', 'shortest path', 'adjacency list'],
  height: 720,
  owner: 'lab-ds',
};

interface Initial extends Record<string, unknown> {
  directed: boolean;
  weighted: boolean;
}

const SAMPLE = (directed: boolean, weighted: boolean) =>
  createGraph(
    ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
    [
      ['A', 'B', 4],
      ['A', 'C', 2],
      ['B', 'D', 5],
      ['C', 'B', 1],
      ['C', 'E', 8],
      ['D', 'E', 2],
      ['D', 'F', 6],
      ['E', 'F', 3],
      ['F', 'G', 1],
    ],
    directed,
    weighted,
    { A: [0.04, 0.5], B: [0.3, 0.08], C: [0.3, 0.92], D: [0.62, 0.08], E: [0.62, 0.92], F: [0.86, 0.5], G: [1, 0.08] },
  );

const GW = 440;
const GH = 300;
const R = 18;

function GraphSvg({ g, marks, uid }: { g: Graph; marks: Record<string, Mark>; uid: string }) {
  const fallback = circleLayout(g.vertices.length, GW / 2, GH / 2, GH / 2 - 36);
  const at = new Map(g.vertices.map((v, i) => [v, g.pos?.[v] ? { x: 30 + g.pos[v]![0] * (GW - 60), y: 30 + g.pos[v]![1] * (GH - 60) } : fallback[i]!]));
  return (
    <svg className="lab-fit" width={GW} height={GH} viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label={`${g.directed ? 'Directed' : 'Undirected'} graph with vertices ${g.vertices.join(', ')} and edges ${g.edges.map((e) => `${e.u}${g.directed ? '→' : '–'}${e.v}${g.weighted ? ` (${e.w})` : ''}`).join(', ')}`}>
      <ArrowDefs id={uid} />
      {g.edges.map((e) => {
        const a = at.get(e.u);
        const b = at.get(e.v);
        if (!a || !b) return null;
        const k = edgeKey(g, e.u, e.v);
        const mk = marks[k];
        // Offset antiparallel directed edges so both stay visible.
        const twin = g.directed && g.edges.some((f) => f.u === e.v && f.v === e.u);
        const nx = b.y - a.y;
        const ny = -(b.x - a.x);
        const len = Math.hypot(nx, ny) || 1;
        const o = twin ? 5 : 0;
        const a2 = { x: a.x + (nx / len) * o, y: a.y + (ny / len) * o };
        const b2 = { x: b.x + (nx / len) * o, y: b.y + (ny / len) * o };
        const [p, q] = trim(a2, b2, R, R + (g.directed ? 3 : 0));
        const accent = mk === 'active' || mk === 'path' || mk === 'new' || mk === 'found';
        return (
          <g key={k}>
            <line className="lab-edge" data-mark={mk} x1={p.x} y1={p.y} x2={q.x} y2={q.y} markerEnd={g.directed ? `url(#${uid}-arrow${accent ? '-accent' : ''})` : undefined} />
            {g.weighted && (
              <text className="lab-edge-label" x={(p.x + q.x) / 2 + (nx / len) * (o + 8)} y={(p.y + q.y) / 2 + (ny / len) * (o + 8)}>
                {e.w}
              </text>
            )}
          </g>
        );
      })}
      {g.vertices.map((v) => {
        const p = at.get(v)!;
        const d = g.dist[v];
        return <NodeCircle key={v} x={p.x} y={p.y} r={R} label={v} mark={marks[`v:${v}`]} sub={d === undefined ? undefined : d === null ? '∞' : d} />;
      })}
    </svg>
  );
}

export default function GraphExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const start = useMemo(() => SAMPLE(Boolean(initial.directed), initial.weighted !== false), []);
  const trace = useTrace<Graph>(start, 'A graph is vertices joined by edges.', 'Edit it freely, then pick a start vertex and run a traversal. Numbers on edges are weights; Dijkstra uses them, BFS and DFS ignore them.');
  const s = trace.frame.state;
  const marks = (trace.frame.marks ?? {}) as Record<string, Mark>;
  const c = trace.committed;
  const [u, setU] = useState('A');
  const [v, setV] = useState('G');
  const [w, setW] = useState('3');
  const [err, setErr] = useState<string | null>(null);
  const vs = c.vertices;
  const pick = (x: string) => (vs.includes(x) ? x : vs[0] ?? '');

  const runEdge = (add: boolean) => {
    const ww = parseInteger(w, { min: 0, max: 99 });
    if (add && ww.error) return setErr(ww.error);
    setErr(null);
    trace.run(add ? addEdge(c, pick(u), pick(v), ww.value ?? 1) : removeEdge(c, pick(u), pick(v)));
  };
  const select = (label: string, value: string, set: (x: string) => void) => (
    <span className="lab-field">
      <label className="lab-field-label" htmlFor={`${uid}-${label}`}>
        {label}
      </label>
      <select id={`${uid}-${label}`} className="select lab-input graph-select" value={pick(value)} onChange={(e) => set(e.target.value)}>
        {vs.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </span>
  );

  return (
    <LabRoot title={meta.title} onKeyDown={trace.onKeyDown} standalone={standalone}>
      <Toolbar>
        <ToolGroup label="Traversals">
          {select('From', u, setU)}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => trace.run(bfs(c, pick(u)))}>
            BFS
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => trace.run(dfs(c, pick(u)))}>
            DFS
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(dijkstra(c, pick(u)))} disabled={!c.weighted} title={c.weighted ? 'Shortest paths by total weight' : 'Turn on weights to run Dijkstra'}>
            Dijkstra
          </button>
        </ToolGroup>
        <ToolGroup label="Edit edges">
          {select('To', v, setV)}
          {c.weighted && <Field label="Weight" value={w} onChange={setW} width="xs" inputMode="numeric" onEnter={() => runEdge(true)} />}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => runEdge(true)}>
            Add edge
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => runEdge(false)}>
            Remove edge
          </button>
        </ToolGroup>
        <ToolGroup label="Edit vertices">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => trace.run(addVertex(c))}>
            Add vertex
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.run(removeVertex(c, pick(v)))}>
            Remove {pick(v)}
          </button>
        </ToolGroup>
      </Toolbar>
      <Toolbar label="Graph kind">
        <label className="lab-check">
          <input type="checkbox" checked={c.directed} onChange={(e) => trace.reset({ ...c, directed: e.target.checked, frontier: [], order: [], dist: {}, prev: {} }, e.target.checked ? 'Directed: each edge goes one way (u → v).' : 'Undirected: each edge works both ways.')} />
          Directed
        </label>
        <label className="lab-check">
          <input type="checkbox" checked={c.weighted} onChange={(e) => trace.reset({ ...c, weighted: e.target.checked, frontier: [], order: [], dist: {}, prev: {} }, e.target.checked ? 'Weighted: edges carry costs.' : 'Unweighted: every edge costs 1.')} />
          Weighted
        </label>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(SAMPLE(c.directed, c.weighted), 'Sample graph restored.')}>
          Sample graph
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => trace.reset(createGraph(['A', 'B', 'C'], [], c.directed, c.weighted), 'Three vertices and no edges. Add some.')}>
          Clear edges
        </button>
      </Toolbar>
      <ErrorText message={err} />
      <Stats
        items={[
          { label: 'V', value: s.vertices.length },
          { label: 'E', value: s.edges.length },
          { label: 'visited', value: s.order.join(' ') || '—' },
        ]}
      />
      <div className="lab-split">
        <Canvas label="Graph drawing" minHeight={GH + 20}>
          {s.vertices.length === 0 ? <p className="lab-empty">No vertices. Add one to start.</p> : <GraphSvg g={s} marks={marks} uid={uid} />}
        </Canvas>
        <div className="lab-stack graph-side">
          <section className="lab-panel" aria-label={s.frontierName || 'Frontier'}>
            <h3 className="lab-panel-title">{s.frontierName || 'frontier'}</h3>
            {s.frontier.length ? (
              <ol className="lab-cells lab-cells-gap graph-frontier">
                {s.frontier.map((x, i) => (
                  <li key={`${x}${i}`} className="lab-cell" data-mark="compare">
                    {x}
                    {s.frontierName === 'priority queue' && s.dist[x] !== undefined && <span className="lab-cell-index">{s.dist[x]}</span>}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="hint">{s.frontierName ? 'empty' : 'Run a traversal to see it.'}</p>
            )}
          </section>
          <section className="lab-panel" aria-label="Adjacency list">
            <h3 className="lab-panel-title">Adjacency list</h3>
            <dl className="lab-kv">
              {s.vertices.map((x) => (
                <div key={x} className="graph-adj">
                  <dt>{x}</dt>
                  <dd>{neighbours(s, x).map((n) => (s.weighted ? `${n.v}(${n.w})` : n.v)).join(', ') || '—'}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
      <Legend marks={['active', 'new', 'compare', 'visited', 'path', 'removed']} labels={{ new: 'discovered', compare: 'in frontier', path: 'tree edge' }} />
      <Narration trace={trace} />
      <TraceControls trace={trace} />
      <KeyboardHint />
      <History trace={trace} />
      <Complexity
        rows={[
          { op: 'BFS / DFS', average: 'O(V + E)', worst: 'O(V + E)', note: 'each vertex and edge handled once (adjacency list)' },
          { op: 'Dijkstra (binary heap)', average: 'O((V + E) log V)', worst: 'O((V + E) log V)', note: 'heapq; non-negative weights only' },
          { op: 'add edge', average: 'O(1)', worst: 'O(1)', note: 'append to a list' },
          { op: 'edge exists? (list)', average: 'O(degree)', worst: 'O(V)', note: 'an adjacency matrix answers in O(1) but uses O(V²) space' },
        ]}
      />
      <About>
        <p>
          BFS and DFS are the same loop with a different container: a <strong>queue</strong> explores level by level and finds fewest-edge paths; a <strong>stack</strong> dives deep first and underlies cycle detection, topological sort and connected components. Dijkstra replaces the queue with a
          <strong> priority queue</strong> keyed by distance.
        </p>
        <p>
          In Python an adjacency list is a <code>dict[str, list[str]]</code>; BFS uses <code>collections.deque</code>, Dijkstra uses <code>heapq</code>. Neighbours are explored in alphabetical order here so every run is reproducible.
        </p>
      </About>
    </LabRoot>
  );
}
