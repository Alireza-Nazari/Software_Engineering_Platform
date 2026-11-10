/**
 * Knowledge graph model (SPEC Part 9.7). Pure and dependency-free so it runs in the Astro
 * build (src/pages/graph/graph.json.ts), in Node scripts (scripts/build-graph.mjs, via native
 * type stripping) and in the browser island (traversals on the fetched JSON).
 * Owner: discover.
 *
 * Nodes are every planned lesson (707 and counting). Edges:
 *   prereq   source = prerequisite, target = the lesson that needs it (directed).
 *            Union of plan prerequisites and written front matter `prerequisites`.
 *   related  lateral link from front matter `related` and `usedLater` (undirected, deduped).
 */

export type LessonStatus = 'missing' | 'draft' | 'complete';
export type EdgeKind = 'prereq' | 'related';

/** What the graph needs from a plan lesson (a structural subset of PlanLesson). */
export interface GraphLessonInput {
  id: string;
  code: string;
  title: string;
  stage: number;
  module: string;
  moduleTitle: string;
  minutes: number;
  awareness: boolean;
  prerequisites: string[];
  href: string;
}

/** What the graph needs from a written lesson's front matter. */
export interface GraphWrittenInput {
  id: string;
  status: 'draft' | 'complete';
  prerequisites?: string[];
  related?: string[];
  usedLater?: string[];
  description?: string;
}

export interface GraphNode {
  id: string;
  code: string;
  title: string;
  stage: number;
  module: string;
  moduleTitle: string;
  minutes: number;
  awareness: boolean;
  status: LessonStatus;
  href: string;
  description?: string;
  /** Curriculum order (0-based), used to break ties in learning paths. */
  order: number;
  /** Layout position (filled by layoutGraph). */
  x: number;
  y: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  kind: EdgeKind;
}

export interface GraphStage {
  number: number;
  title: string;
  shortTitle: string;
  href: string;
  /** Layout centre of the stage cluster (filled by layoutGraph). */
  x: number;
  y: number;
  r: number;
}

export interface KnowledgeGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stages: GraphStage[];
}

export interface GraphIssue {
  level: 'error' | 'warning';
  message: string;
}

export interface BuildGraphInput {
  lessons: GraphLessonInput[];
  written: GraphWrittenInput[];
  stages: Omit<GraphStage, 'x' | 'y' | 'r'>[];
}

/** Builds nodes and deduplicated edges. Unknown ids are dropped and reported as issues. */
export function buildGraph(input: BuildGraphInput): { graph: KnowledgeGraph; issues: GraphIssue[] } {
  const issues: GraphIssue[] = [];
  const written = new Map(input.written.map((w) => [w.id, w]));
  const ids = new Set(input.lessons.map((l) => l.id));
  const nodes: GraphNode[] = input.lessons.map((l, order) => {
    const w = written.get(l.id);
    return {
      id: l.id,
      code: l.code,
      title: l.title,
      stage: l.stage,
      module: l.module,
      moduleTitle: l.moduleTitle,
      minutes: l.minutes,
      awareness: l.awareness,
      status: w ? w.status : 'missing',
      href: l.href,
      ...(w?.description ? { description: w.description } : {}),
      order,
      x: 0,
      y: 0,
    };
  });
  for (const w of input.written) {
    if (!ids.has(w.id)) issues.push({ level: 'warning', message: `written lesson ${w.id} is not in the plan (not shown in the graph)` });
  }

  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const add = (source: string, target: string, kind: EdgeKind, origin: string) => {
    if (source === target) return;
    if (!ids.has(source) || !ids.has(target)) {
      issues.push({ level: 'warning', message: `${origin}: unknown lesson ${ids.has(source) ? target : source}` });
      return;
    }
    if (kind === 'prereq') {
      const key = `p|${source}|${target}`;
      if (seen.has(key)) return;
      seen.add(key);
    } else {
      // Related is undirected; a prerequisite pair never needs a second, related edge.
      const [a, b] = source < target ? [source, target] : [target, source];
      if (seen.has(`r|${a}|${b}`) || seen.has(`p|${source}|${target}`) || seen.has(`p|${target}|${source}`)) return;
      seen.add(`r|${a}|${b}`);
    }
    edges.push({ source, target, kind });
  };

  for (const l of input.lessons) {
    for (const p of l.prerequisites) add(p, l.id, 'prereq', `plan prerequisites of ${l.id}`);
    for (const p of written.get(l.id)?.prerequisites ?? []) add(p, l.id, 'prereq', `prerequisites of ${l.id}`);
  }
  for (const l of input.lessons) {
    const w = written.get(l.id);
    if (!w) continue;
    for (const r of w.related ?? []) add(l.id, r, 'related', `related of ${l.id}`);
    for (const r of w.usedLater ?? []) add(l.id, r, 'related', `usedLater of ${l.id}`);
  }
  // Related edges added before a later prerequisite edge for the same pair: drop them.
  const prereqPairs = new Set(edges.filter((e) => e.kind === 'prereq').map((e) => `${e.source}|${e.target}`));
  const finalEdges = edges.filter((e) => e.kind === 'prereq' || !(prereqPairs.has(`${e.source}|${e.target}`) || prereqPairs.has(`${e.target}|${e.source}`)));

  for (const cycle of findPrereqCycles(nodes.map((n) => n.id), finalEdges)) {
    issues.push({ level: 'error', message: `prerequisite cycle: ${cycle.join(' -> ')}` });
  }

  const stages = input.stages.map((s) => ({ ...s, x: 0, y: 0, r: 0 }));
  return { graph: { nodes, edges: finalEdges, stages }, issues };
}

// ------------------------------------------------------------------ adjacency + traversal

export interface Adjacency {
  /** id -> prerequisites (direct). */
  prereqs: Map<string, string[]>;
  /** id -> lessons that list it as a prerequisite (direct dependents). */
  dependents: Map<string, string[]>;
  /** id -> related lessons (both directions). */
  related: Map<string, string[]>;
}

export function adjacency(edges: GraphEdge[]): Adjacency {
  const prereqs = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  const related = new Map<string, string[]>();
  const push = (m: Map<string, string[]>, k: string, v: string) => {
    const list = m.get(k);
    if (list) list.push(v);
    else m.set(k, [v]);
  };
  for (const e of edges) {
    if (e.kind === 'prereq') {
      push(prereqs, e.target, e.source);
      push(dependents, e.source, e.target);
    } else {
      push(related, e.source, e.target);
      push(related, e.target, e.source);
    }
  }
  return { prereqs, dependents, related };
}

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const out = new Set<string>();
  const stack = [...(next.get(start) ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (out.has(id) || id === start) continue;
    out.add(id);
    for (const n of next.get(id) ?? []) if (!out.has(n)) stack.push(n);
  }
  return out;
}

/** Every lesson that must come before `id` (transitive prerequisites). */
export function ancestors(adj: Adjacency, id: string): Set<string> {
  return walk(id, adj.prereqs);
}

/** Every lesson that builds on `id` (transitive dependents). */
export function descendants(adj: Adjacency, id: string): Set<string> {
  return walk(id, adj.dependents);
}

/**
 * Suggested learning path to `id`: its transitive prerequisites plus itself, in an order that
 * respects every prerequisite edge (Kahn's algorithm), ties broken by curriculum order.
 * `skip` removes lessons the learner already knows (they still satisfy ordering).
 */
export function learningPath(adj: Adjacency, id: string, orderOf: (id: string) => number, skip: (id: string) => boolean = () => false): string[] {
  const set = ancestors(adj, id);
  set.add(id);
  const indeg = new Map<string, number>();
  for (const n of set) indeg.set(n, (adj.prereqs.get(n) ?? []).filter((p) => set.has(p)).length);
  const ready = [...set].filter((n) => indeg.get(n) === 0);
  const out: string[] = [];
  while (ready.length) {
    ready.sort((a, b) => orderOf(a) - orderOf(b));
    const n = ready.shift()!;
    out.push(n);
    for (const d of adj.dependents.get(n) ?? []) {
      if (!set.has(d)) continue;
      const k = (indeg.get(d) ?? 0) - 1;
      indeg.set(d, k);
      if (k === 0) ready.push(d);
    }
  }
  // Nodes left over sit on a cycle: append them in curriculum order so nothing is lost.
  if (out.length < set.size) out.push(...[...set].filter((n) => !out.includes(n)).sort((a, b) => orderOf(a) - orderOf(b)));
  return out.filter((n) => n === id || !skip(n));
}

/** Prerequisite cycles (each reported once, as a closed path). */
export function findPrereqCycles(ids: string[], edges: GraphEdge[]): string[][] {
  const adj = adjacency(edges);
  const color = new Map<string, 0 | 1 | 2>();
  const cycles: string[][] = [];
  const stack: string[] = [];
  const visit = (start: string) => {
    // Iterative DFS over dependents so long chains do not overflow the call stack.
    const frames: { id: string; i: number }[] = [{ id: start, i: 0 }];
    color.set(start, 1);
    stack.push(start);
    while (frames.length) {
      const f = frames[frames.length - 1]!;
      const next = adj.dependents.get(f.id) ?? [];
      if (f.i < next.length) {
        const n = next[f.i++]!;
        const c = color.get(n) ?? 0;
        if (c === 0) {
          color.set(n, 1);
          stack.push(n);
          frames.push({ id: n, i: 0 });
        } else if (c === 1) {
          cycles.push([...stack.slice(stack.indexOf(n)), n]);
        }
      } else {
        color.set(f.id, 2);
        stack.pop();
        frames.pop();
      }
    }
  };
  for (const id of ids) if ((color.get(id) ?? 0) === 0) visit(id);
  return cycles;
}

/** Edges whose prerequisite crosses a stage boundary: the "cross-stage chains" of SPEC 9.7. */
export function crossStageEdges(graph: KnowledgeGraph): GraphEdge[] {
  const stageOf = new Map(graph.nodes.map((n) => [n.id, n.stage]));
  return graph.edges.filter((e) => e.kind === 'prereq' && stageOf.get(e.source) !== stageOf.get(e.target));
}

// ------------------------------------------------------------------ search

/** Case- and accent-insensitive token match over code, title and module. Best first. */
export function searchNodes(nodes: GraphNode[], query: string, limit = 12): GraphNode[] {
  const q = normalize(query).trim();
  if (!q) return [];
  const words = q.split(/\s+/);
  const scored: { n: GraphNode; s: number }[] = [];
  for (const n of nodes) {
    const title = normalize(n.title);
    const hay = `${n.code} ${title} ${normalize(n.moduleTitle)}`;
    if (!words.every((w) => hay.includes(w))) continue;
    let s = 0;
    if (n.code === q || n.code.startsWith(q)) s += 100;
    if (title === q) s += 80;
    else if (title.startsWith(q)) s += 50;
    else if (new RegExp(`\\b${escapeRe(words[0]!)}`).test(title)) s += 20;
    if (n.status !== 'missing') s += 5;
    scored.push({ n, s: s - n.order / 10000 });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.n);
}

export function normalize(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ------------------------------------------------------------------ wire format

/**
 * Compact JSON served at /graph/graph.json (fetched by the island, cached offline by the
 * service worker). Module metadata is stored once; nodes reference it by index, statuses are
 * small integers and coordinates are integers. About 4x smaller than KnowledgeGraph.
 */
export interface PackedGraph {
  v: 1;
  stages: { n: number; t: string; s: string; h: string; x: number; y: number; r: number }[];
  /** [stage, slug, title, hrefPrefix]; hrefPrefix + lesson slug + '/' is the lesson URL. */
  modules: [number, string, string, string][];
  /** [id, code, title, moduleIndex, minutes, status (0 missing, 1 draft, 2 complete), awareness (0|1), x, y] */
  nodes: [string, string, string, number, number, 0 | 1 | 2, 0 | 1, number, number][];
  /** [sourceIndex, targetIndex, kind (0 prereq, 1 related)] */
  edges: [number, number, 0 | 1][];
}

const STATUS_CODE: Record<LessonStatus, 0 | 1 | 2> = { missing: 0, draft: 1, complete: 2 };
const STATUS_OF: LessonStatus[] = ['missing', 'draft', 'complete'];

export function packGraph(g: KnowledgeGraph): PackedGraph {
  const modules: PackedGraph['modules'] = [];
  const modIdx = new Map<string, number>();
  const nodeIdx = new Map(g.nodes.map((n, i) => [n.id, i]));
  const nodes = g.nodes.map((n): PackedGraph['nodes'][number] => {
    const key = `${n.stage}|${n.module}`;
    let mi = modIdx.get(key);
    if (mi === undefined) {
      const slug = n.id.split('/').pop() ?? '';
      const prefix = n.href.endsWith(`${slug}/`) ? n.href.slice(0, -(slug.length + 1)) : n.href;
      mi = modules.push([n.stage, n.module, n.moduleTitle, prefix]) - 1;
      modIdx.set(key, mi);
    }
    return [n.id, n.code, n.title, mi, n.minutes, STATUS_CODE[n.status], n.awareness ? 1 : 0, Math.round(n.x), Math.round(n.y)];
  });
  const edges = g.edges.map((e): PackedGraph['edges'][number] => [nodeIdx.get(e.source)!, nodeIdx.get(e.target)!, e.kind === 'prereq' ? 0 : 1]);
  const stages = g.stages.map((s) => ({ n: s.number, t: s.title, s: s.shortTitle, h: s.href, x: Math.round(s.x), y: Math.round(s.y), r: Math.round(s.r) }));
  return { v: 1, stages, modules, nodes, edges };
}

export function unpackGraph(p: PackedGraph): KnowledgeGraph {
  const nodes: GraphNode[] = p.nodes.map(([id, code, title, mi, minutes, st, aw, x, y], order) => {
    const [stage, module, moduleTitle, prefix] = p.modules[mi]!;
    const slug = id.split('/').pop() ?? '';
    return { id, code, title, stage, module, moduleTitle, minutes, awareness: aw === 1, status: STATUS_OF[st]!, href: `${prefix}${slug}/`, order, x, y };
  });
  const edges: GraphEdge[] = p.edges.map(([s, t, k]) => ({ source: nodes[s]!.id, target: nodes[t]!.id, kind: k === 0 ? 'prereq' : 'related' }));
  const stages: GraphStage[] = p.stages.map((s) => ({ number: s.n, title: s.t, shortTitle: s.s, href: s.h, x: s.x, y: s.y, r: s.r }));
  return { nodes, edges, stages };
}
