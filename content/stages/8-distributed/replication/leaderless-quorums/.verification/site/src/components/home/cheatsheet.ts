/**
 * Cheat-sheet data (BUILD-TIME ONLY): per written lesson, its key points (flashcards.yaml)
 * and the glossary terms it defines, rendered from inline Markdown. Auto-generated, so a
 * sheet grows as lessons are written (SPEC 5: auto-generated printable cheat sheet). Owner: home.
 */
import { getCollection } from 'astro:content';
import { renderInline } from '../../lib/markdown/render';
import type { PlanLesson } from '../../lib/curriculum/types';

export interface SheetLesson {
  lesson: PlanLesson;
  points: string[];
  terms: { term: string; definition: string }[];
}

let data: Promise<{ points: Map<string, string[]>; terms: Map<string, { term: string; definition: string }[]> }> | null = null;

function load() {
  data ??= (async () => {
    const [cards, glossary] = await Promise.all([getCollection('flashcards'), getCollection('glossary')]);
    const points = new Map<string, string[]>();
    for (const c of cards) points.set(c.id, await Promise.all(c.data.keyPoints.map((k) => renderInline(k.text))));
    const terms = new Map<string, { term: string; definition: string }[]>();
    for (const g of glossary) terms.set(g.id, await Promise.all(g.data.terms.map(async (t) => ({ term: t.term, definition: await renderInline(t.definition) }))));
    return { points, terms };
  })();
  return data;
}

export async function sheetFor(lessons: PlanLesson[]): Promise<SheetLesson[]> {
  const { points, terms } = await load();
  return lessons
    .map((lesson) => ({ lesson, points: points.get(lesson.id) ?? [], terms: terms.get(lesson.id) ?? [] }))
    .filter((s) => s.points.length > 0 || s.terms.length > 0);
}

/** Number of lessons with cheat-sheet material, by lesson id. */
export async function sheetLessonIds(): Promise<Set<string>> {
  const { points, terms } = await load();
  return new Set([...points.entries()].filter(([, v]) => v.length).map(([k]) => k).concat([...terms.entries()].filter(([, v]) => v.length).map(([k]) => k)));
}
