/**
 * Client-side lesson lookup backed by the prerendered /knowledge/lessons.json (see
 * src/pages/knowledge/lessons.json.ts). Fetched once per page and cached. Owner: data.
 */
import { href } from '../paths';

export interface LessonLite {
  id: string;
  code: string;
  title: string;
  href: string;
  stage: number;
  minutes: number;
}

type Raw = Record<string, [string, string, string, number, number]>;
let cache: Promise<Map<string, LessonLite>> | null = null;

export function loadLessonIndex(): Promise<Map<string, LessonLite>> {
  if (!cache)
    cache = fetch(href('/knowledge/lessons.json'))
      .then((r) => (r.ok ? (r.json() as Promise<Raw>) : ({} as Raw)))
      .then((raw) => new Map(Object.entries(raw).map(([id, [code, title, h, stage, minutes]]) => [id, { id, code, title, href: h, stage, minutes }])))
      .catch(() => {
        cache = null;
        return new Map<string, LessonLite>();
      });
  return cache;
}
