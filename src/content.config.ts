/**
 * Content collections (Astro content layer). Owner: foundation.
 * Lessons live outside src/ in content/stages/<stageDir>/<module>/<lesson>/ with:
 *   index.mdx        front matter: SPEC Part 4.1 (src/lib/content/schema.ts)
 *   quiz.yaml        questions with per-option explanations
 *   flashcards.yaml  key points (each emits a card) + extra cards
 *   exercises.yaml   graded exercises with hints, solutions and tests
 *   glossary.yaml    (optional) terms this lesson defines
 * Every entry id is the lesson id (s1/basics/integers), so data files join on id.
 * SEA_CONTENT_DIR overrides the root (used by tests to build fixture content).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  examFileSchema,
  exercisesFileSchema,
  flashcardsFileSchema,
  glossaryFileSchema,
  lessonFrontmatterSchema,
  projectFrontmatterSchema,
  quizFileSchema,
  stageOverviewSchema,
} from './lib/content/schema';
import { hasExamFiles } from './lib/content/exam-files';
import { lessonIdFromPath } from './lib/content/paths';

const CONTENT_DIR = process.env.SEA_CONTENT_DIR ?? './content/stages';
const PROJECTS_DIR = process.env.SEA_PROJECTS_DIR ?? './content/projects';

const byLessonPath = ({ entry }: { entry: string }) => lessonIdFromPath(entry) ?? entry.replace(/\.[^.]+$/, '');
const byStageDir = ({ entry }: { entry: string }) => entry.split('/')[0] ?? entry;

const lessons = defineCollection({
  loader: glob({ pattern: '*/*/*/index.mdx', base: CONTENT_DIR, generateId: byLessonPath }),
  schema: lessonFrontmatterSchema,
});
const quizzes = defineCollection({
  loader: glob({ pattern: '*/*/*/quiz.yaml', base: CONTENT_DIR, generateId: byLessonPath }),
  schema: quizFileSchema,
});
const flashcards = defineCollection({
  loader: glob({ pattern: '*/*/*/flashcards.yaml', base: CONTENT_DIR, generateId: byLessonPath }),
  schema: flashcardsFileSchema,
});
const exercises = defineCollection({
  loader: glob({ pattern: '*/*/*/exercises.yaml', base: CONTENT_DIR, generateId: byLessonPath }),
  schema: exercisesFileSchema,
});
const glossary = defineCollection({
  loader: glob({ pattern: '*/*/*/glossary.yaml', base: CONTENT_DIR, generateId: byLessonPath }),
  schema: glossaryFileSchema,
});
const stages = defineCollection({
  loader: glob({ pattern: '*/stage.mdx', base: CONTENT_DIR, generateId: byStageDir }),
  schema: stageOverviewSchema,
});
// Exam files are optional until stage exams are authored; the glob loader warns when nothing matches.
const exams = defineCollection({
  loader: hasExamFiles()
    ? glob({ pattern: '*/exam*.yaml', base: CONTENT_DIR, generateId: ({ entry }) => entry.replace(/\.yaml$/, '') })
    : { name: 'no-exams', load: async () => {} },
  schema: examFileSchema,
});
const projects = defineCollection({
  loader: glob({ pattern: '*/index.mdx', base: PROJECTS_DIR, generateId: byStageDir }),
  schema: projectFrontmatterSchema,
});

export const collections = { lessons, quizzes, flashcards, exercises, glossary, stages, exams, projects };
