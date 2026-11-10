/**
 * Path ↔ ID conventions for content files. Pure; used by content.config.ts and scripts.
 *   content/stages/1-python/basics/integers/index.mdx   -> lesson id  s1/basics/integers
 *   content/stages/1-python/basics/integers/quiz.yaml   -> data id    s1/basics/integers
 * Owner: foundation.
 */

export const LESSON_DATA_FILES = ['quiz.yaml', 'flashcards.yaml', 'exercises.yaml', 'glossary.yaml'] as const;

/** Directory names for the ten stages (mirrors scripts/build-plan.mjs STAGE_DIRS). */
export const STAGE_DIRS: Record<number, string> = {
  0: '0-environment',
  1: '1-python',
  2: '2-dsa',
  3: '3-systems',
  4: '4-databases',
  5: '5-backend',
  6: '6-design',
  7: '7-infrastructure',
  8: '8-distributed',
  9: '9-practice',
};

const LESSON_PATH = /^(\d)-[a-z0-9-]+\/([a-z0-9-]+)\/([a-z0-9-]+)\/[^/]+$/;

/** Lesson id from a path relative to content/stages ("1-python/basics/integers/index.mdx"). */
export function lessonIdFromPath(relPath: string): string | null {
  const m = LESSON_PATH.exec(relPath.replace(/\\/g, '/'));
  if (!m) return null;
  return `s${m[1]}/${m[2]}/${m[3]}`;
}

/** Relative directory of a lesson ("1-python/basics/integers") from its id. */
export function lessonDirFromId(id: string): string | null {
  const m = /^s(\d)\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(id);
  if (!m) return null;
  const dir = STAGE_DIRS[Number(m[1])];
  return dir ? `${dir}/${m[2]}/${m[3]}` : null;
}
