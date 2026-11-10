/**
 * Deterministic knowledge-graph layout, computed once at build time (d3-force in Node), so the
 * browser never runs a simulation: no layout jank, identical maps across visits, nothing to
 * animate under prefers-reduced-motion. Owner: discover.
 *
 * Stages are clusters placed along a two-row "snake" in curriculum order (0-4 left to right,
 * 5-9 right to left), so the zero-to-hero progression reads as one continuous path and
 * cross-stage chains stay short. Inside a cluster, prerequisite links pull chains together and
 * module anchors keep each module in its own sector.
 */
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationLinkDatum, type SimulationNodeDatum } from 'd3-force';
import type { KnowledgeGraph } from './index.ts';

interface SimNode extends SimulationNodeDatum {
  id: string;
  ax: number;
  ay: number;
}

interface SimLink extends SimulationLinkDatum<SimNode> {
  kind: string;
}

export interface LayoutOptions {
  ticks?: number;
  /** Spacing unit; node radius is ~4 at this scale. */
  unit?: number;
}

export function layoutGraph(graph: KnowledgeGraph, opts: LayoutOptions = {}): KnowledgeGraph {
  const ticks = opts.ticks ?? 400;
  const unit = opts.unit ?? 11;
  const byStage = new Map<number, typeof graph.nodes>();
  for (const n of graph.nodes) {
    const list = byStage.get(n.stage);
    if (list) list.push(n);
    else byStage.set(n.stage, [n]);
  }
  const stageNums = graph.stages.map((s) => s.number).filter((s) => byStage.has(s));
  const radius = (s: number) => Math.max(5, Math.sqrt(byStage.get(s)?.length ?? 1)) * unit * 1.25;

  // Snake placement: first half left -> right on row 0, second half right -> left on row 1.
  const perRow = Math.ceil(stageNums.length / 2);
  const rows = [stageNums.slice(0, perRow), stageNums.slice(perRow).reverse()];
  const rowHeight = Math.max(...stageNums.map(radius)) * 2 + unit * 8;
  const centers = new Map<number, { x: number; y: number; r: number }>();
  // Column widths are shared by both rows so the two halves line up vertically.
  const colWidth = Array.from({ length: perRow }, (_, c) => Math.max(...rows.map((r) => (r[c] !== undefined ? radius(r[c]) * 2 : 0))) + unit * 9);
  rows.forEach((row, ri) => {
    let x = 0;
    for (let c = 0; c < perRow; c++) {
      const w = colWidth[c]!;
      const s = row[c];
      if (s !== undefined) centers.set(s, { x: x + w / 2, y: ri * rowHeight, r: radius(s) });
      x += w;
    }
  });

  // Module anchors: evenly spaced on a ring at 55 % of the stage radius, in module order.
  const anchor = new Map<string, { x: number; y: number }>();
  for (const s of stageNums) {
    const c = centers.get(s)!;
    const modules = [...new Set(byStage.get(s)!.map((n) => n.module))];
    modules.forEach((m, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / modules.length;
      const k = modules.length === 1 ? 0 : 0.55;
      anchor.set(`${s}|${m}`, { x: c.x + Math.cos(a) * c.r * k, y: c.y + Math.sin(a) * c.r * k });
    });
  }

  const sim: SimNode[] = graph.nodes.map((n) => {
    const a = anchor.get(`${n.stage}|${n.module}`) ?? { x: 0, y: 0 };
    return { id: n.id, ax: a.x, ay: a.y, x: a.x + ((n.order * 7.3) % 13) - 6, y: a.y + ((n.order * 3.7) % 11) - 5 };
  });
  const idx = new Map(sim.map((n, i) => [n.id, i]));
  const links = graph.edges
    .filter((e) => idx.has(e.source) && idx.has(e.target))
    .map((e) => ({ source: idx.get(e.source)!, target: idx.get(e.target)!, kind: e.kind }));
  const stageOf = new Map(graph.nodes.map((n) => [n.id, n.stage]));

  const simulation = forceSimulation<SimNode>(sim)
    .force(
      'link',
      forceLink<SimNode, SimLink>(links)
        .id((_, i) => i)
        .distance((l) => (l.kind === 'prereq' ? unit * 1.6 : unit * 3))
        // Cross-stage and related links are drawn but barely pull, so clusters keep their shape.
        // (d3 has resolved source/target to node objects by the time strength is evaluated.)
        .strength((l) => {
          const s = stageOf.get((l.source as SimNode).id);
          const t = stageOf.get((l.target as SimNode).id);
          if (s !== t) return 0.005;
          return l.kind === 'prereq' ? 0.6 : 0.05;
        }),
    )
    .force('charge', forceManyBody<SimNode>().strength(-unit * 2.2).distanceMax(unit * 14))
    .force('x', forceX<SimNode>((d) => d.ax).strength(0.09))
    .force('y', forceY<SimNode>((d) => d.ay).strength(0.09))
    .force('collide', forceCollide<SimNode>(unit * 0.62))
    .stop();
  for (let i = 0; i < ticks; i++) simulation.tick();

  const pos = new Map(sim.map((n) => [n.id, n]));
  const round = (v: number) => Math.round(v * 10) / 10;
  const nodes = graph.nodes.map((n) => {
    const p = pos.get(n.id)!;
    return { ...n, x: round(p.x ?? 0), y: round(p.y ?? 0) };
  });
  // Stage halo = bounding circle of its nodes (so labels sit outside the cluster).
  const stages = graph.stages.map((s) => {
    const members = nodes.filter((n) => n.stage === s.number);
    const c = centers.get(s.number);
    if (!members.length || !c) return { ...s, x: 0, y: 0, r: 0 };
    const cx = members.reduce((a, n) => a + n.x, 0) / members.length;
    const cy = members.reduce((a, n) => a + n.y, 0) / members.length;
    const r = Math.max(...members.map((n) => Math.hypot(n.x - cx, n.y - cy))) + unit;
    return { ...s, x: round(cx), y: round(cy), r: round(r) };
  });
  return { nodes, edges: graph.edges, stages };
}
