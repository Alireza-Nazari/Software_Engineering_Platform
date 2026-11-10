/**
 * Build-time assembly of the knowledge graph from the plan and the written lessons.
 * BUILD-TIME ONLY (imports the curriculum and astro:content). Cached per build. Owner: discover.
 */
import { getCollection } from 'astro:content';
import { getAllLessons, getStages, lessonHref, stageHref, STAGE_SHORT_TITLES } from '../curriculum';
import { buildGraph, type GraphIssue, type KnowledgeGraph } from './index';
import { layoutGraph } from './layout';

let cache: Promise<{ graph: KnowledgeGraph; issues: GraphIssue[] }> | null = null;

export function getKnowledgeGraph(): Promise<{ graph: KnowledgeGraph; issues: GraphIssue[] }> {
  cache ??= (async () => {
    const written = await getCollection('lessons');
    const { graph, issues } = buildGraph({
      lessons: getAllLessons().map((l) => ({ ...l, href: lessonHref(l) })),
      written: written.map((e) => ({
        id: e.id,
        status: e.data.status,
        prerequisites: e.data.prerequisites,
        related: e.data.related,
        usedLater: e.data.usedLater,
        ...(e.data.description ? { description: e.data.description } : {}),
      })),
      stages: getStages().map((s) => ({ number: s.number, title: s.title, shortTitle: STAGE_SHORT_TITLES[s.number] ?? s.title, href: stageHref(s) })),
    });
    return { graph: layoutGraph(graph), issues };
  })();
  return cache;
}
