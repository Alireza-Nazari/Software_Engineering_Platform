// Builds the knowledge graph from the plan and written lessons' front matter with the same
// model and layout the site uses (src/lib/graph), validates it and writes
// src/generated/discover/graph.json (gitignored) plus a summary (SPEC 5 "forward/backward
// links", Phase 5 "link audit").
//   node scripts/build-graph.mjs     report, write JSON
//   --quiet                          only errors
//   --strict                         warnings fail too
//   --no-layout                      skip the force layout (faster audit)
// Errors (exit 1): prerequisite cycles. Warnings: links to lessons not in the plan.
// The /graph/ page builds its data through Astro (src/pages/graph/graph.json.ts).
// Owner: discover.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildGraph, crossStageEdges, packGraph } from '../src/lib/graph/index.ts';
import { layoutGraph } from '../src/lib/graph/layout.ts';
import { lessonHref, loadDiscoverContent, printIssues } from '../src/lib/graph/node-content.mjs';

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const strict = args.includes('--strict');
const noLayout = args.includes('--no-layout');

const { plan, written } = loadDiscoverContent();
const { graph, issues } = buildGraph({
  lessons: plan.lessons.map((l) => ({ ...l, href: lessonHref(l) })),
  written: written.map((w) => ({
    id: w.id,
    status: w.fm.status === 'complete' ? 'complete' : 'draft',
    prerequisites: w.fm.prerequisites ?? [],
    related: w.fm.related ?? [],
    usedLater: w.fm.usedLater ?? [],
  })),
  stages: plan.stages.map((s) => ({ number: s.number, title: s.title, shortTitle: s.title, href: `/learn/${s.dir}/` })),
});
const out = noLayout ? graph : layoutGraph(graph);
mkdirSync('src/generated/discover', { recursive: true });
writeFileSync('src/generated/discover/graph.json', JSON.stringify(packGraph(out)));

const { errors, warnings } = printIssues('graph', issues, quiet);
if (!quiet) {
  const prereq = graph.edges.filter((e) => e.kind === 'prereq').length;
  const related = graph.edges.length - prereq;
  const isolated = graph.nodes.filter((n) => !graph.edges.some((e) => e.source === n.id || e.target === n.id)).length;
  console.log(
    `graph: ${graph.nodes.length} lessons, ${prereq} prerequisite and ${related} related edges, ${crossStageEdges(graph).length} cross-stage, ${isolated} isolated; ${errors} error(s), ${warnings} warning(s)`,
  );
}
process.exit(errors > 0 || (strict && warnings > 0) ? 1 : 0);
