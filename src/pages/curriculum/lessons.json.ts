/**
 * /curriculum/lessons.json — compact lesson index for client islands (dashboard, explorer
 * mastery overlay). Shape: LessonIndexFile in src/components/home/lesson-index.ts. Owner: home.
 */
import { getAllLessons, getStages, STAGE_SHORT_TITLES } from '../../lib/curriculum';
import { getWrittenLessons } from '../../lib/content/written';
import { encodeLessonIndex } from '../../components/home/lesson-index';

export async function GET() {
  const written = await getWrittenLessons();
  const file = encodeLessonIndex(
    getStages().map((s) => ({ n: s.number, dir: s.dir, title: STAGE_SHORT_TITLES[s.number] ?? s.title })),
    getAllLessons(),
    written,
  );
  return new Response(JSON.stringify(file), { headers: { 'Content-Type': 'application/json' } });
}
