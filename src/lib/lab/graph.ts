/**
 * Graph editor model and traversals: add/remove vertices and edges (directed or not, weighted
 * or not), BFS, DFS (iterative, explicit stack) and Dijkstra. Pure step generators.
 * Vertex marks use key "v:<name>", edge marks "e:<u>-<v>" (u < v for undirected).
 * Owner: lab-ds.
 */
import { Recorder, clone, type Mark, type Op } from './trace';

export interface GEdge {
  u: string;
  v: string;
  w: number;
}

export interface Graph {
  directed: boolean;
  weighted: boolean;
  vertices: string[];
  edges: GEdge[];
  /** Normalized drawing positions (0..1); vertices without one are placed on free slots. */
  pos: Record<string, [number, number]>;
  /** Traversal bookkeeping shown beside the drawing. */
  frontier: string[];
  frontierName: string;
  order: string[];
  dist: Record<string, number | null>;
  prev: Record<string, string | null>;
}

export const G_MAX = 10;
export const NAMES = 'ABCDEFGHIJ'.split('');

/** Free drawing slots for vertices, in the order new vertices take them. */
export const SLOTS: [number, number][] = [
  [0.08, 0.5], [0.32, 0.15], [0.32, 0.85], [0.6, 0.15], [0.6, 0.85], [0.84, 0.5], [0.97, 0.12], [0.08, 0.1], [0.46, 0.5], [0.97, 0.88],
];

export function freeSlot(pos: Record<string, [number, number]>): [number, number] {
  const used = Object.values(pos);
  return SLOTS.find(([x, y]) => !used.some(([a, b]) => Math.abs(a - x) < 0.05 && Math.abs(b - y) < 0.05)) ?? [0.5, 0.5];
}

export function createGraph(vertices: string[], edges: [string, string, number?][], directed = false, weighted = false, positions: Record<string, [number, number]> = {}): Graph {
  const pos: Record<string, [number, number]> = {};
  for (const v of vertices) pos[v] = positions[v] ?? freeSlot(pos);
  return { directed, weighted, vertices: [...vertices], edges: edges.map(([u, v, w]) => ({ u, v, w: w ?? 1 })), pos, frontier: [], frontierName: '', order: [], dist: {}, prev: {} };
}

export function edgeKey(g: Pick<Graph, 'directed'>, u: string, v: string): string {
  return g.directed || u < v ? `e:${u}-${v}` : `e:${v}-${u}`;
}

/** Neighbours in alphabetical order (deterministic traversals), with weights. */
export function neighbours(g: Graph, u: string): { v: string; w: number }[] {
  const out: { v: string; w: number }[] = [];
  for (const e of g.edges) {
    if (e.u === u) out.push({ v: e.v, w: e.w });
    else if (!g.directed && e.v === u) out.push({ v: e.u, w: e.w });
  }
  return out.sort((a, b) => a.v.localeCompare(b.v));
}

function clean(g: Graph): Graph {
  return { ...clone(g), frontier: [], frontierName: '', order: [], dist: {}, prev: {} };
}

export function addVertex(src: Graph): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  const name = NAMES.find((n) => !s.vertices.includes(n));
  if (!name || s.vertices.length >= G_MAX) {
    rec.add(`The editor holds at most ${G_MAX} vertices so every label stays readable.`, { tone: 'danger' });
    return rec.op('add vertex');
  }
  s.vertices.push(name);
  s.vertices.sort();
  s.pos[name] = freeSlot(s.pos);
  rec.add(`Add vertex ${name}. It has no edges yet: degree 0.`, { tone: 'success', marks: { [`v:${name}`]: 'new' } });
  return rec.op(`add ${name}`);
}

export function removeVertex(src: Graph, name: string): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  if (!s.vertices.includes(name)) {
    rec.add(`There is no vertex ${name}.`, { tone: 'danger' });
    return rec.op(`remove ${name}`);
  }
  const touching = s.edges.filter((e) => e.u === name || e.v === name);
  rec.add(`Remove ${name} and its ${touching.length} incident edge${touching.length === 1 ? '' : 's'}.`, { marks: { [`v:${name}`]: 'removed', ...Object.fromEntries(touching.map((e) => [edgeKey(s, e.u, e.v), 'removed' as Mark])) } });
  s.vertices = s.vertices.filter((v) => v !== name);
  delete s.pos[name];
  s.edges = s.edges.filter((e) => e.u !== name && e.v !== name);
  rec.add(`Done. In an adjacency list this costs O(V + E) in the worst case: every list may mention ${name}.`, { tone: 'success' });
  return rec.op(`remove ${name}`);
}

export function addEdge(src: Graph, u: string, v: string, w = 1): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  if (!s.vertices.includes(u) || !s.vertices.includes(v)) {
    rec.add(`Both endpoints must exist (vertices: ${s.vertices.join(', ')}).`, { tone: 'danger' });
    return rec.op(`edge ${u}${v}`);
  }
  if (u === v) {
    rec.add('Self-loops are allowed in general graphs, but this editor leaves them out to keep the drawing clear.', { tone: 'danger' });
    return rec.op(`edge ${u}${v}`);
  }
  const existing = s.edges.find((e) => (e.u === u && e.v === v) || (!s.directed && e.u === v && e.v === u));
  if (existing) {
    existing.w = w;
    rec.add(`Edge ${u}${s.directed ? '→' : '–'}${v} already exists${s.weighted ? `; weight set to ${w}` : ''}.`, { tone: 'info', marks: { [edgeKey(s, u, v)]: 'found' } });
    return rec.op(`edge ${u}${v}`);
  }
  s.edges.push({ u, v, w });
  rec.add(`Add edge ${u}${s.directed ? ' → ' : ' – '}${v}${s.weighted ? ` with weight ${w}` : ''}: append ${v} to ${u}’s adjacency list${s.directed ? '' : ` and ${u} to ${v}’s`}. O(1).`, { tone: 'success', marks: { [edgeKey(s, u, v)]: 'new', [`v:${u}`]: 'active', [`v:${v}`]: 'active' } });
  return rec.op(`edge ${u}${v}`);
}

export function removeEdge(src: Graph, u: string, v: string): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  const i = s.edges.findIndex((e) => (e.u === u && e.v === v) || (!s.directed && e.u === v && e.v === u));
  if (i < 0) {
    rec.add(`There is no edge ${u}${s.directed ? '→' : '–'}${v}.`, { tone: 'danger' });
    return rec.op(`unlink ${u}${v}`);
  }
  rec.add(`Remove edge ${u}${s.directed ? '→' : '–'}${v}.`, { marks: { [edgeKey(s, u, v)]: 'removed' } });
  s.edges.splice(i, 1);
  rec.add('Removed. With adjacency lists this scans the endpoint’s list: O(degree).', { tone: 'success' });
  return rec.op(`unlink ${u}${v}`);
}

function visitedMarks(s: Graph, extra: Record<string, Mark> = {}): Record<string, Mark> {
  const m: Record<string, Mark> = {};
  for (const v of s.order) m[`v:${v}`] = 'visited';
  for (const v of s.frontier) if (!m[`v:${v}`]) m[`v:${v}`] = 'compare';
  for (const [v, p] of Object.entries(s.prev)) if (p) m[edgeKey(s, p, v)] = 'path';
  return { ...m, ...extra };
}

export function bfs(src: Graph, start: string): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  if (!s.vertices.includes(start)) {
    rec.add(`Start vertex ${start} does not exist.`, { tone: 'danger' });
    return rec.op(`bfs ${start}`);
  }
  s.frontierName = 'queue';
  const seen = new Set([start]);
  s.frontier = [start];
  s.dist = { [start]: 0 };
  s.prev = { [start]: null };
  rec.add(`BFS from ${start}: put it in the queue and mark it discovered.`, { detail: 'A FIFO queue makes BFS explore in rings: all vertices at distance 1, then 2, and so on.', marks: visitedMarks(s, { [`v:${start}`]: 'active' }) });
  while (s.frontier.length) {
    const u = s.frontier.shift()!;
    s.order.push(u);
    rec.add(`Dequeue ${u} (distance ${s.dist[u]}) and visit it.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active' }) });
    for (const { v } of neighbours(s, u)) {
      if (seen.has(v)) {
        rec.add(`${v} was already discovered: skip.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active', [edgeKey(s, u, v)]: 'muted' }) });
        continue;
      }
      seen.add(v);
      s.frontier.push(v);
      s.dist[v] = s.dist[u]! + 1;
      s.prev[v] = u;
      rec.add(`Discover ${v} through ${u}: distance ${s.dist[v]}. Enqueue it.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active', [`v:${v}`]: 'new', [edgeKey(s, u, v)]: 'active' }) });
    }
  }
  const unreached = s.vertices.filter((v) => !seen.has(v));
  rec.add(`Queue empty. Visit order: ${s.order.join(', ')}.${unreached.length ? ` Not reachable from ${start}: ${unreached.join(', ')}.` : ''}`, {
    detail: 'The highlighted edges form the BFS tree: each one gives a shortest path (fewest edges) from the start. O(V + E).',
    tone: 'success',
    marks: visitedMarks(s),
  });
  return rec.op(`bfs ${start}`);
}

export function dfs(src: Graph, start: string): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  if (!s.vertices.includes(start)) {
    rec.add(`Start vertex ${start} does not exist.`, { tone: 'danger' });
    return rec.op(`dfs ${start}`);
  }
  s.frontierName = 'stack';
  const stack: [string, string | null][] = [[start, null]];
  const sync = () => (s.frontier = stack.map(([v]) => v));
  sync();
  const visited = new Set<string>();
  rec.add(`DFS from ${start}: push it on the stack.`, { detail: 'A LIFO stack makes DFS go as deep as possible before backtracking; recursion uses the call stack the same way.', marks: visitedMarks(s, { [`v:${start}`]: 'active' }) });
  while (stack.length) {
    const [u, from] = stack.pop()!;
    sync();
    if (visited.has(u)) {
      rec.add(`Pop ${u}: already visited, skip.`, { marks: visitedMarks(s) });
      continue;
    }
    visited.add(u);
    s.order.push(u);
    s.prev[u] = from;
    rec.add(from ? `Pop ${u} (reached from ${from}) and visit it.` : `Pop ${u} and visit it.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active' }) });
    const ns = neighbours(s, u)
      .map((n) => n.v)
      .filter((v) => !visited.has(v));
    // Push in reverse so the alphabetically first neighbour is explored first.
    for (const v of [...ns].reverse()) stack.push([v, u]);
    sync();
    if (ns.length) rec.add(`Push unvisited neighbours ${ns.join(', ')} (the top of the stack is explored next).`, { marks: visitedMarks(s, { [`v:${u}`]: 'active' }) });
    else rec.add(`${u} has no unvisited neighbours: backtrack.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active' }) });
  }
  rec.add(`Stack empty. Visit order: ${s.order.join(', ')}. O(V + E).`, { tone: 'success', marks: visitedMarks(s) });
  return rec.op(`dfs ${start}`);
}

export function dijkstra(src: Graph, start: string): Op<Graph> {
  const s = clean(src);
  const rec = new Recorder(() => clone(s));
  if (!s.vertices.includes(start)) {
    rec.add(`Start vertex ${start} does not exist.`, { tone: 'danger' });
    return rec.op(`dijkstra ${start}`);
  }
  if (s.edges.some((e) => e.w < 0)) {
    rec.add('Dijkstra requires non-negative weights. Use Bellman-Ford when edges can be negative.', { tone: 'danger' });
    return rec.op(`dijkstra ${start}`);
  }
  s.frontierName = 'priority queue';
  for (const v of s.vertices) {
    s.dist[v] = null;
    s.prev[v] = null;
  }
  s.dist[start] = 0;
  const done = new Set<string>();
  const pq = () => s.vertices.filter((v) => !done.has(v) && s.dist[v] !== null).sort((a, b) => s.dist[a]! - s.dist[b]! || a.localeCompare(b));
  s.frontier = pq();
  rec.add(`Dijkstra from ${start}: dist[${start}] = 0, every other distance is ∞.`, { detail: 'Always settle the closest unsettled vertex. With non-negative weights its distance can never improve later.', marks: visitedMarks(s, { [`v:${start}`]: 'active' }) });
  for (;;) {
    const q = pq();
    if (!q.length) break;
    const u = q[0]!;
    done.add(u);
    s.order.push(u);
    s.frontier = pq();
    rec.add(`Settle ${u}: the smallest tentative distance, ${s.dist[u]}.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active' }) });
    for (const { v, w } of neighbours(s, u)) {
      if (done.has(v)) continue;
      const nd = s.dist[u]! + w;
      const old = s.dist[v];
      if (old === null || nd < old) {
        s.dist[v] = nd;
        s.prev[v] = u;
        s.frontier = pq();
        rec.add(`Relax ${u}→${v}: ${s.dist[u]} + ${w} = ${nd} < ${old ?? '∞'}. Update dist[${v}] = ${nd}.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active', [`v:${v}`]: 'new', [edgeKey(s, u, v)]: 'active' }) });
      } else {
        rec.add(`Relax ${u}→${v}: ${s.dist[u]} + ${w} = ${nd} is not better than ${old}. Keep it.`, { marks: visitedMarks(s, { [`v:${u}`]: 'active', [`v:${v}`]: 'compare', [edgeKey(s, u, v)]: 'muted' }) });
      }
    }
  }
  s.frontier = [];
  rec.add(`All reachable vertices settled. Highlighted edges form the shortest-path tree from ${start}. O((V + E) log V) with a binary heap.`, { tone: 'success', marks: visitedMarks(s) });
  return rec.op(`dijkstra ${start}`);
}
