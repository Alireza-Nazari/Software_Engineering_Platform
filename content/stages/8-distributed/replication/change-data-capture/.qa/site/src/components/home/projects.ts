/**
 * Projects catalogue (BUILD-TIME ONLY: uses astro:content). Written guides from
 * content/projects/<slug>/index.mdx win; stages without a written capstone guide fall back to
 * the SPEC Part 11 outline in ./capstone.ts. Owner: home.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { CAPSTONE, type CapstoneMilestone } from './capstone';

export interface ProjectInfo {
  slug: string;
  kind: 'capstone' | 'mini';
  stage: number;
  title: string;
  summary: string;
  /** "outline" = no written guide yet (SPEC milestones only). */
  status: 'outline' | 'draft' | 'complete';
  milestones: CapstoneMilestone[];
  entry?: CollectionEntry<'projects'>;
}

let cache: Promise<ProjectInfo[]> | null = null;

export function getProjects(): Promise<ProjectInfo[]> {
  cache ??= (async () => {
    let entries: CollectionEntry<'projects'>[] = [];
    try {
      entries = await getCollection('projects');
    } catch {
      entries = [];
    }
    const written: ProjectInfo[] = entries.map((e) => ({
      slug: e.id,
      kind: e.data.kind,
      stage: e.data.stage,
      title: e.data.title,
      summary: e.data.summary,
      status: e.data.status,
      milestones: e.data.milestones,
      entry: e,
    }));
    const capstoneStages = new Set(written.filter((p) => p.kind === 'capstone').map((p) => p.stage));
    const outlines: ProjectInfo[] = CAPSTONE.filter((c) => !capstoneStages.has(c.stage)).map((c) => ({
      slug: c.slug,
      kind: 'capstone',
      stage: c.stage,
      title: c.title,
      summary: c.summary,
      status: 'outline',
      milestones: c.milestones,
    }));
    return [...written, ...outlines].sort((a, b) => a.stage - b.stage || (a.kind === b.kind ? a.title.localeCompare(b.title) : a.kind === 'capstone' ? -1 : 1));
  })();
  return cache;
}
