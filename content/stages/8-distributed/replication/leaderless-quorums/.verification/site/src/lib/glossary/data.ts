/**
 * Build-time glossary assembly from the `glossary` and `lessons` collections.
 * BUILD-TIME ONLY. Cached per build. Owner: discover.
 */
import { getCollection } from 'astro:content';
import { getAllLessons, getLesson, lessonHref } from '../curriculum';
import { buildGlossary, plainText, type GlossaryEntry, type GlossaryIssue, type GlossaryLessonRef } from './index';

let cache: Promise<{ entries: GlossaryEntry[]; issues: GlossaryIssue[] }> | null = null;

const orderOf = new Map(getAllLessons().map((l, i) => [l.id, i]));

/** Reference to a lesson for backlinks; written front matter wins over the plan for the title. */
export function lessonRef(id: string, title?: string): GlossaryLessonRef | null {
  const l = getLesson(id);
  if (!l) return null;
  return { lessonId: id, code: l.code, title: title ?? l.title, stage: l.stage, href: lessonHref(l), order: orderOf.get(id) ?? 0 };
}

export function getGlossary(): Promise<{ entries: GlossaryEntry[]; issues: GlossaryIssue[] }> {
  cache ??= (async () => {
    const [glossaries, lessons] = await Promise.all([getCollection('glossary'), getCollection('lessons')]);
    const titles = new Map(lessons.map((l) => [l.id, l.data.title]));
    const sources = glossaries.flatMap((g) => {
      const lesson = lessonRef(g.id, titles.get(g.id));
      return lesson ? [{ lesson, terms: g.data.terms }] : [];
    });
    const bodies = lessons.flatMap((l) => {
      const lesson = lessonRef(l.id, l.data.title);
      return lesson ? [{ lesson, text: plainText(l.body ?? '') }] : [];
    });
    return buildGlossary(sources, bodies);
  })();
  return cache;
}
