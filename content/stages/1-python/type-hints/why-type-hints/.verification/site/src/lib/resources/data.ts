/**
 * Build-time resources assembly from the `lessons` collection front matter.
 * BUILD-TIME ONLY. Cached per build. Owner: discover.
 */
import { getCollection } from 'astro:content';
import { getAllLessons, getLesson, lessonHref } from '../curriculum';
import { buildResources, type Resource, type ResourceIssue } from './index';

let cache: Promise<{ resources: Resource[]; issues: ResourceIssue[] }> | null = null;

export function getResources(): Promise<{ resources: Resource[]; issues: ResourceIssue[] }> {
  cache ??= (async () => {
    const orderOf = new Map(getAllLessons().map((l, i) => [l.id, i]));
    const lessons = await getCollection('lessons');
    const sources = lessons.flatMap((e) => {
      const l = getLesson(e.id);
      if (!l) return [];
      return [{ lesson: { lessonId: e.id, code: l.code, title: e.data.title, stage: l.stage, href: lessonHref(l), order: orderOf.get(e.id) ?? 0 }, references: e.data.references }];
    });
    return buildResources(sources);
  })();
  return cache;
}
