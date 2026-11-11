/**
 * Which plan lessons have an MDX file (draft or complete). BUILD-TIME ONLY. Cached per build.
 * Owner: foundation.
 */
import { getCollection } from 'astro:content';

let cache: Promise<Map<string, 'draft' | 'complete'>> | null = null;

export function getWrittenLessons(): Promise<Map<string, 'draft' | 'complete'>> {
  cache ??= getCollection('lessons').then((entries) => new Map(entries.map((e) => [e.id, e.data.status])));
  return cache;
}
