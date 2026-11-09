import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  adjacency,
  ancestors,
  buildGraph,
  crossStageEdges,
  descendants,
  findPrereqCycles,
  learningPath,
  packGraph,
  searchNodes,
  unpackGraph,
  type GraphLessonInput,
} from '../../../src/lib/graph';
import { layoutGraph } from '../../../src/lib/graph/layout';

const L = (id: string, stage: number, prerequisites: string[] = [], title = id): GraphLessonInput => {
  const [, module, slug] = id.split('/');
  return { id, code: `${stage}.01.0${id.length % 9}`, title, stage, module: module!, moduleTitle: module!, minutes: 30, awareness: false, prerequisites, href: `/learn/${stage}-x/${module}/${slug}/` };
};

const lessons = [
  L('s1/functions/functions', 1, [], 'Functions'),
  L('s1/functions/closures', 1, ['s1/functions/functions'], 'Closures'),
  L('s1/functions/decorators', 1, ['s1/functions/closures'], 'Decorators'),
  L('s5/web/middleware', 5, [], 'Middleware'),
  L('s6/arch/dependency-injection', 6, ['s5/web/middleware'], 'Dependency injection'),
];
const stages = [1, 5, 6].map((n) => ({ number: n, title: `Stage ${n}`, shortTitle: `S${n}`, href: `/learn/${n}/` }));

describe('buildGraph', () => {
  it('unions plan and front matter prerequisites, adds related edges and reports unknown ids', () => {
    const { graph, issues } = buildGraph({
      lessons,
      stages,
      written: [
        { id: 's5/web/middleware', status: 'complete', prerequisites: ['s1/functions/decorators'], related: ['s6/arch/dependency-injection', 's9/nope/missing'] },
        { id: 's1/functions/closures', status: 'draft', usedLater: ['s1/functions/decorators'] },
      ],
    });
    expect(graph.nodes).toHaveLength(5);
    expect(graph.nodes.find((n) => n.id === 's5/web/middleware')!.status).toBe('complete');
    expect(graph.nodes.find((n) => n.id === 's1/functions/closures')!.status).toBe('draft');
    expect(graph.nodes.find((n) => n.id === 's1/functions/functions')!.status).toBe('missing');
    const prereqs = graph.edges.filter((e) => e.kind === 'prereq');
    expect(prereqs).toHaveLength(4);
    // related to a prerequisite pair is dropped (closures -> decorators is already a prereq edge)
    expect(graph.edges.filter((e) => e.kind === 'related')).toEqual([]);
    expect(issues.some((i) => i.message.includes('s9/nope/missing'))).toBe(true);
    expect(crossStageEdges(graph).map((e) => `${e.source}>${e.target}`)).toEqual(['s1/functions/decorators>s5/web/middleware', 's5/web/middleware>s6/arch/dependency-injection']);
  });

  it('dedupes related edges in both directions', () => {
    const { graph } = buildGraph({
      lessons,
      stages,
      written: [
        { id: 's1/functions/functions', status: 'complete', related: ['s5/web/middleware'] },
        { id: 's5/web/middleware', status: 'complete', related: ['s1/functions/functions'] },
      ],
    });
    expect(graph.edges.filter((e) => e.kind === 'related')).toHaveLength(1);
  });
});

describe('traversal', () => {
  const { graph } = buildGraph({ lessons, stages, written: [{ id: 's5/web/middleware', status: 'complete', prerequisites: ['s1/functions/decorators'] }] });
  const adj = adjacency(graph.edges);
  const order = new Map(graph.nodes.map((n) => [n.id, n.order]));

  it('walks the cross-stage chain Functions -> Closures -> Decorators -> Middleware -> DI', () => {
    expect([...ancestors(adj, 's6/arch/dependency-injection')].sort()).toEqual(['s1/functions/closures', 's1/functions/decorators', 's1/functions/functions', 's5/web/middleware']);
    expect(descendants(adj, 's1/functions/functions').has('s6/arch/dependency-injection')).toBe(true);
    expect(learningPath(adj, 's6/arch/dependency-injection', (id) => order.get(id)!)).toEqual([
      's1/functions/functions',
      's1/functions/closures',
      's1/functions/decorators',
      's5/web/middleware',
      's6/arch/dependency-injection',
    ]);
  });

  it('skips known lessons but always keeps the target', () => {
    const path = learningPath(adj, 's1/functions/decorators', (id) => order.get(id)!, (id) => id !== 's1/functions/closures');
    expect(path).toEqual(['s1/functions/closures', 's1/functions/decorators']);
  });

  it('finds prerequisite cycles', () => {
    const cycles = findPrereqCycles(['a', 'b', 'c'], [
      { source: 'a', target: 'b', kind: 'prereq' },
      { source: 'b', target: 'c', kind: 'prereq' },
      { source: 'c', target: 'a', kind: 'prereq' },
    ]);
    expect(cycles).toHaveLength(1);
    expect(cycles[0]![0]).toBe(cycles[0]![cycles[0]!.length - 1]);
    expect(findPrereqCycles(graph.nodes.map((n) => n.id), graph.edges)).toEqual([]);
  });

  it('searches by title, code and module, best match first', () => {
    expect(searchNodes(graph.nodes, 'clos')[0]!.id).toBe('s1/functions/closures');
    expect(searchNodes(graph.nodes, 'DEPENDENCY inj')[0]!.id).toBe('s6/arch/dependency-injection');
    expect(searchNodes(graph.nodes, '')).toEqual([]);
  });
});

describe('wire format and layout', () => {
  it('pack/unpack round-trips nodes, hrefs and edges', () => {
    const { graph } = buildGraph({ lessons, stages, written: [{ id: 's1/functions/closures', status: 'complete', related: ['s5/web/middleware'] }] });
    const back = unpackGraph(JSON.parse(JSON.stringify(packGraph(graph))));
    expect(back.nodes.map((n) => [n.id, n.href, n.status, n.stage])).toEqual(graph.nodes.map((n) => [n.id, n.href, n.status, n.stage]));
    expect(back.edges).toEqual(graph.edges);
  });

  it('lays out the real plan deterministically with every node placed', () => {
    const plan = JSON.parse(readFileSync('coverage/plan.json', 'utf8')) as { lessons: GraphLessonInput[]; stages: { number: number; title: string }[] };
    const input = {
      lessons: plan.lessons.map((l) => ({ ...l, href: '/' })),
      written: [],
      stages: plan.stages.map((s) => ({ number: s.number, title: s.title, shortTitle: '', href: '/' })),
    };
    const a = layoutGraph(buildGraph(input).graph, { ticks: 60 });
    const b = layoutGraph(buildGraph(input).graph, { ticks: 60 });
    expect(a.nodes.map((n) => [n.x, n.y])).toEqual(b.nodes.map((n) => [n.x, n.y]));
    expect(a.nodes.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true);
    expect(a.stages.filter((s) => s.r > 0)).toHaveLength(plan.stages.length);
    expect(findPrereqCycles(a.nodes.map((n) => n.id), a.edges)).toEqual([]);
  });
});
