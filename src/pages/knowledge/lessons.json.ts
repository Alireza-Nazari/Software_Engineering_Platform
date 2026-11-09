/**
 * Compact lesson index for client islands of the data team (Knowledge Base, Markdown export,
 * activity panel): { [lessonId]: [code, title, href, stage, minutes] }. Prerendered to
 * /knowledge/lessons.json so islands never import the 600 KB plan. Owner: data.
 */
import { getAllLessons, lessonHref } from '../../lib/curriculum';

export function GET() {
  const index: Record<string, [string, string, string, number, number]> = {};
  for (const l of getAllLessons()) index[l.id] = [l.code, l.title, lessonHref(l), l.stage, l.minutes];
  return new Response(JSON.stringify(index), { headers: { 'Content-Type': 'application/json' } });
}
