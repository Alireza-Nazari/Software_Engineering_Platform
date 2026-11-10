/**
 * Resources library model (SPEC Part 9.10): every reference across the academy, deduplicated
 * by URL, with the lessons that cite it. Pure and dependency-free (build, scripts, tests).
 * Owner: discover.
 */

export const RESOURCE_TYPE_LABELS = {
  docs: 'Official docs',
  book: 'Book',
  course: 'Course',
  paper: 'Paper',
  article: 'Article',
  video: 'Video',
  talk: 'Talk',
  repo: 'Repository',
  spec: 'Specification',
  tool: 'Tool',
} as const;

export type ResourceType = keyof typeof RESOURCE_TYPE_LABELS;

/** Same fields as the front matter reference schema (src/lib/content/schema.ts). */
export interface ReferenceInput {
  title: string;
  author: string;
  type: ResourceType;
  url: string;
  section?: string;
  version?: string;
  why: string;
  free: boolean;
  offline: boolean;
  license?: string;
  verified?: boolean;
  verifiedAt?: string;
}

export interface ResourceCitation {
  lessonId: string;
  code: string;
  title: string;
  stage: number;
  href: string;
  order: number;
  /** Section cited by this lesson, and why, when they differ per lesson. */
  section?: string;
  why: string;
}

export interface Resource {
  /** Stable id derived from the normalized URL. */
  id: string;
  url: string;
  host: string;
  title: string;
  author: string;
  type: ResourceType;
  version?: string;
  license?: string;
  free: boolean;
  offline: boolean;
  verified: boolean;
  verifiedAt?: string;
  stages: number[];
  citations: ResourceCitation[];
}

export interface ResourceIssue {
  level: 'error' | 'warning';
  message: string;
}

/** Normalizes a URL for deduplication: lower-case host, no www, no trailing slash, no tracking params. */
export function normalizeUrl(u: string): string {
  try {
    const url = new URL(u);
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '');
    for (const p of [...url.searchParams.keys()]) if (/^utm_/i.test(p)) url.searchParams.delete(p);
    let s = url.toString();
    if (url.pathname !== '/' && s.endsWith('/') && !url.search && !url.hash) s = s.slice(0, -1);
    return s.replace(/^http:\/\//, 'https://');
  } catch {
    return u.trim();
  }
}

export function hostOf(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
}

function hashId(s: string): string {
  // FNV-1a 32-bit, base 36: short, stable ids for anchors.
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `r-${(h >>> 0).toString(36)}`;
}

export function buildResources(
  sources: { lesson: Omit<ResourceCitation, 'section' | 'why'>; references: ReferenceInput[] }[],
): { resources: Resource[]; issues: ResourceIssue[] } {
  const issues: ResourceIssue[] = [];
  const byUrl = new Map<string, Resource>();
  for (const src of [...sources].sort((a, b) => a.lesson.order - b.lesson.order)) {
    for (const r of src.references) {
      const key = normalizeUrl(r.url);
      let res = byUrl.get(key);
      if (!res) {
        res = {
          id: hashId(key),
          url: r.url,
          host: hostOf(r.url),
          title: r.title,
          author: r.author,
          type: r.type,
          free: r.free,
          offline: r.offline,
          verified: !!r.verified,
          stages: [],
          citations: [],
          ...(r.version ? { version: r.version } : {}),
          ...(r.license ? { license: r.license } : {}),
          ...(r.verifiedAt ? { verifiedAt: r.verifiedAt } : {}),
        };
        byUrl.set(key, res);
      } else {
        if (res.type !== r.type || res.free !== r.free || res.offline !== r.offline) {
          issues.push({ level: 'warning', message: `${src.lesson.lessonId}: reference ${r.url} disagrees with an earlier citation on type/free/offline` });
        }
        // Verification is per URL: the most recent verification wins.
        if (r.verified && (!res.verified || (r.verifiedAt ?? '') > (res.verifiedAt ?? ''))) {
          res.verified = true;
          if (r.verifiedAt) res.verifiedAt = r.verifiedAt;
        }
      }
      if (res.citations.some((c) => c.lessonId === src.lesson.lessonId)) {
        issues.push({ level: 'warning', message: `${src.lesson.lessonId}: reference ${r.url} is listed twice` });
        continue;
      }
      res.citations.push({ ...src.lesson, why: r.why, ...(r.section ? { section: r.section } : {}) });
      if (!res.stages.includes(src.lesson.stage)) res.stages.push(src.lesson.stage);
    }
  }
  const resources = [...byUrl.values()];
  for (const r of resources) r.stages.sort((a, b) => a - b);
  // Most-cited first, then curriculum order of first citation, then title.
  resources.sort((a, b) => b.citations.length - a.citations.length || a.citations[0]!.order - b.citations[0]!.order || a.title.localeCompare(b.title));
  return { resources, issues };
}

export interface ResourceFilter {
  q?: string;
  type?: ResourceType | '';
  stage?: number | null;
  /** 'free' | 'paid' | '' */
  cost?: string;
  /** Only resources that may be stored offline. */
  offline?: boolean;
  /** Only verified links. */
  verified?: boolean;
}

/** The same predicate the page's client filter applies (kept here so it is unit-tested). */
export function matchesResource(r: Pick<Resource, 'title' | 'author' | 'host' | 'type' | 'stages' | 'free' | 'offline' | 'verified'> & { citations: { title: string; why: string }[] }, f: ResourceFilter): boolean {
  if (f.type && r.type !== f.type) return false;
  if (f.stage !== undefined && f.stage !== null && !r.stages.includes(f.stage)) return false;
  if (f.cost === 'free' && !r.free) return false;
  if (f.cost === 'paid' && r.free) return false;
  if (f.offline && !r.offline) return false;
  if (f.verified && !r.verified) return false;
  const q = (f.q ?? '').trim().toLowerCase();
  if (!q) return true;
  const hay = `${r.title} ${r.author} ${r.host} ${r.citations.map((c) => `${c.title} ${c.why}`).join(' ')}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}
