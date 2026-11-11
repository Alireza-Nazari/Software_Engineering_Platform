/**
 * Lesson render context — FINAL contract. Built by the lesson route
 * (src/pages/learn/[stage]/[module]/[lesson]/index.astro) from front matter + data files +
 * plan, and exposed to MDX wrappers through Astro.locals.lesson. Owner: foundation.
 */
import type {
  Exercise,
  GlossaryTerm,
  KeyPoint,
  LessonFrontmatter,
  QuizQuestion,
  Flashcard,
  Reference,
} from '../lib/content/schema';
import type { PlanLesson } from '../lib/curriculum/types';

export type { Exercise, GlossaryTerm, KeyPoint, LessonFrontmatter, QuizQuestion, Flashcard, Reference };

export interface LessonRenderContext {
  id: string;
  plan: PlanLesson;
  frontmatter: LessonFrontmatter;
  quiz: QuizQuestion[];
  keyPoints: KeyPoint[];
  cards: Flashcard[];
  exercises: Exercise[];
  glossary: GlossaryTerm[];
}

/** Five evidence-based mastery levels (SPEC Part 10.1), plus "none" before first open. */
export const MASTERY_LEVELS = ['none', 'introduced', 'learning', 'practiced', 'proficient', 'mastered'] as const;
export type MasteryLevel = (typeof MASTERY_LEVELS)[number];

export const MASTERY_LABELS: Record<MasteryLevel, string> = {
  none: 'Not started',
  introduced: 'Introduced',
  learning: 'Learning',
  practiced: 'Practiced',
  proficient: 'Proficient',
  mastered: 'Mastered',
};

/**
 * Minimal, serializable lesson summary passed to client islands (never the whole plan).
 */
export interface LessonRef {
  id: string;
  code: string;
  title: string;
  href: string;
  stage: number;
  minutes: number;
  awareness: boolean;
  written: boolean;
}
