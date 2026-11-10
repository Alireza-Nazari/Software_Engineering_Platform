/**
 * Content contracts (SPEC Part 4.1, 4.3, 8). Single source of truth for:
 *   - lesson front matter (content/stages/<stageDir>/<module>/<lesson>/index.mdx)
 *   - quiz.yaml, flashcards.yaml, exercises.yaml, glossary.yaml beside each lesson
 *   - reference metadata
 * Used by src/content.config.ts (Astro build) AND scripts/lint-content.mjs (Node, via
 * native type stripping), so this file must only import 'astro/zod' and use erasable TS.
 * Owner: foundation. Changes are contract changes: update docs/CONTRACTS.md too.
 */
import { z } from 'astro/zod';

export const ORIGINS = ['roadmap', 'additional', 'advanced'] as const;
export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export const STATUSES = ['draft', 'complete'] as const;
export const MASTERY_DIMENSIONS = ['recognize', 'explain', 'implement', 'debug', 'design', 'evaluate'] as const;
export const REFERENCE_TYPES = ['docs', 'book', 'course', 'paper', 'article', 'video', 'talk', 'repo', 'spec', 'tool'] as const;
export const BLOOM_LEVELS = ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'] as const;
export const EXERCISE_KINDS = ['conceptual', 'code-reading', 'debugging', 'coding', 'design'] as const;
export const RUNNABLE_LANGS = ['python', 'sql', 'ts'] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'kebab-case slug');
export const lessonIdSchema = z.string().regex(/^s\d\/[a-z0-9-]+\/[a-z0-9-]+$/, 'lesson id like s1/basics/integers');
export const syllabusIdSchema = z.string().regex(/^S\d-M\d{2}-I\d{3}(?:-\d{2})?$/, 'syllabus id like S1-M01-I004 or S1-M01-I004-02');

/** SPEC Part 8: every reference records full metadata. */
export const referenceSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1).describe('Author or organization'),
  type: z.enum(REFERENCE_TYPES),
  url: z.url(),
  section: z.string().optional().describe('Relevant chapter or section'),
  version: z.string().optional().describe('Version or edition'),
  why: z.string().min(1).describe('Why it is useful for this lesson'),
  free: z.boolean(),
  offline: z.boolean().describe('May legally be stored for offline reading'),
  license: z.string().optional(),
  verified: z.boolean().default(false),
  verifiedAt: z.string().optional(),
});

export const masterySchema = z
  .object(Object.fromEntries(MASTERY_DIMENSIONS.map((d) => [d, z.array(z.string().min(1)).default([])])) as {
    [K in (typeof MASTERY_DIMENSIONS)[number]]: z.ZodDefault<z.ZodArray<z.ZodString>>;
  })
  .partial()
  .default({});

/** SPEC Part 4.1 front matter. */
export const lessonFrontmatterSchema = z.object({
  id: lessonIdSchema,
  code: z.string().regex(/^\d\.\d{2}\.\d{2}$/, 'display code like 1.03.02'),
  title: z.string().min(3),
  description: z.string().optional().describe('One-sentence summary for search and cards'),
  stage: z.number().int().min(0).max(9),
  module: slug,
  slug,
  order: z.number().int().min(1),
  origin: z.enum(ORIGINS).default('roadmap'),
  awareness: z.boolean().default(false),
  status: z.enum(STATUSES).default('draft'),
  version: z.string().regex(/^\d+\.\d+(?:\.\d+)?$/, 'version like 1.0.0').default('0.1.0'),
  updated: z.coerce.date(),
  syllabusItems: z.array(syllabusIdSchema).default([]),
  prerequisites: z.array(lessonIdSchema).default([]),
  related: z.array(lessonIdSchema).default([]),
  usedLater: z.array(lessonIdSchema).default([]),
  /** Later lessons this one mentions on purpose (with a one-line definition). Silences the forward-reference rule. */
  forwardRefs: z.array(lessonIdSchema).default([]),
  estimatedMinutes: z.number().int().min(5).max(120),
  difficulty: z.enum(DIFFICULTIES),
  tags: z.array(z.string()).default([]),
  objectives: z.array(z.string().min(1)).default([]),
  mastery: masterySchema,
  references: z.array(referenceSchema).default([]),
});

// ---------- quiz.yaml ----------
const questionBase = {
  id: z.string().min(1),
  prompt: z.string().min(1),
  code: z.string().optional(),
  lang: z.string().optional(),
  concept: z.string().optional().describe('Concept tag used by adaptive recommendations'),
  misconception: z.string().optional().describe('Misconception this question probes'),
  bloom: z.enum(BLOOM_LEVELS).optional(),
};
export const quizOptionSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1),
  correct: z.boolean().default(false),
  explanation: z.string().min(1).describe('Why this option is right or wrong — required for every option'),
});
const singleQuestion = z
  .object({ ...questionBase, type: z.literal('single'), options: z.array(quizOptionSchema).min(2).max(6) })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, { message: 'single-choice question needs exactly one correct option' });
const multipleQuestion = z
  .object({ ...questionBase, type: z.literal('multiple'), options: z.array(quizOptionSchema).min(2).max(8) })
  .refine((q) => q.options.some((o) => o.correct), { message: 'multiple-choice question needs at least one correct option' });
const outputQuestion = z
  .object({ ...questionBase, type: z.literal('output'), code: z.string().min(1), options: z.array(quizOptionSchema).min(2).max(6) })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, { message: 'output question needs exactly one correct option' });
const trueFalseQuestion = z.object({
  ...questionBase,
  type: z.literal('true-false'),
  answer: z.boolean(),
  explanation: z.object({ true: z.string().min(1), false: z.string().min(1) }),
});
export const quizQuestionSchema = z.union([singleQuestion, multipleQuestion, outputQuestion, trueFalseQuestion]);
export const quizFileSchema = z.object({ questions: z.array(quizQuestionSchema).default([]) });

// ---------- flashcards.yaml ----------
export const cardSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'card id: lowercase, digits, hyphens'),
  front: z.string().min(1),
  back: z.string().min(1),
  tags: z.array(z.string()).default([]),
});
export const keyPointSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  text: z.string().min(1).describe('The key-point bullet (inline Markdown)'),
  card: z.object({ front: z.string().min(1), back: z.string().min(1) }).describe('Flashcard emitted from this key point'),
});
export const flashcardsFileSchema = z.object({
  keyPoints: z.array(keyPointSchema).default([]),
  cards: z.array(cardSchema).default([]),
});

// ---------- exercises.yaml ----------
export const exerciseSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    title: z.string().min(1),
    kind: z.enum(EXERCISE_KINDS),
    bloom: z.enum(BLOOM_LEVELS),
    difficulty: z.enum(DIFFICULTIES).optional(),
    prompt: z.string().min(1).describe('Markdown'),
    lang: z.enum(RUNNABLE_LANGS).optional(),
    starter: z.string().optional().describe('Starter or buggy code shown to the learner'),
    solution: z.string().optional().describe('Reference solution, hidden until requested'),
    tests: z.string().optional().describe('test_* functions run against the learner code (pytest-style)'),
    hints: z.array(z.string().min(1)).default([]),
    answer: z.string().optional().describe('Model answer for conceptual and design exercises'),
    explanation: z.string().optional(),
    rubric: z.array(z.string().min(1)).default([]),
  })
  .superRefine((e, ctx) => {
    if ((e.kind === 'coding' || e.kind === 'debugging') && !(e.solution && e.tests && e.lang)) {
      ctx.addIssue({ code: 'custom', message: `${e.kind} exercise "${e.id}" needs lang, solution and tests` });
    }
    if (e.kind === 'debugging' && !e.starter) ctx.addIssue({ code: 'custom', message: `debugging exercise "${e.id}" needs starter (the buggy code)` });
    if ((e.kind === 'conceptual' || e.kind === 'design' || e.kind === 'code-reading') && !e.answer) {
      ctx.addIssue({ code: 'custom', message: `${e.kind} exercise "${e.id}" needs a model answer` });
    }
  });
export const exercisesFileSchema = z.object({ exercises: z.array(exerciseSchema).default([]) });

// ---------- glossary.yaml ----------
export const glossaryTermSchema = z.object({
  term: z.string().min(1),
  definition: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  seeAlso: z.array(z.string()).default([]),
});
export const glossaryFileSchema = z.object({ terms: z.array(glossaryTermSchema).default([]) });

// ---------- stage overview + exam (content/stages/<stageDir>/stage.mdx, exam.yaml) ----------
export const stageOverviewSchema = z.object({
  stage: z.number().int().min(0).max(9),
  title: z.string().optional(),
  summary: z.string().optional(),
  status: z.enum(STATUSES).default('draft'),
  updated: z.coerce.date().optional(),
});
export const examFileSchema = z.object({
  stage: z.number().int().min(0).max(9),
  kind: z.enum(['entry', 'final']).default('final'),
  questions: z.array(quizQuestionSchema).default([]),
  design: z.object({ prompt: z.string().min(1), rubric: z.array(z.string().min(1)).min(1) }).optional(),
});

// ---------- projects (content/projects/<slug>/index.mdx) ----------
export const projectFrontmatterSchema = z.object({
  title: z.string().min(1),
  kind: z.enum(['capstone', 'mini']),
  stage: z.number().int().min(0).max(9),
  summary: z.string().min(1),
  status: z.enum(STATUSES).default('draft'),
  milestones: z
    .array(z.object({ id: z.string().min(1), title: z.string().min(1), acceptance: z.array(z.string().min(1)).default([]) }))
    .default([]),
});

export type LessonFrontmatter = z.infer<typeof lessonFrontmatterSchema>;
export type Reference = z.infer<typeof referenceSchema>;
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
export type QuizOption = z.infer<typeof quizOptionSchema>;
export type QuizFile = z.infer<typeof quizFileSchema>;
export type Flashcard = z.infer<typeof cardSchema>;
export type KeyPoint = z.infer<typeof keyPointSchema>;
export type FlashcardsFile = z.infer<typeof flashcardsFileSchema>;
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExercisesFile = z.infer<typeof exercisesFileSchema>;
export type GlossaryTerm = z.infer<typeof glossaryTermSchema>;
export type ExamFile = z.infer<typeof examFileSchema>;
export type ProjectFrontmatter = z.infer<typeof projectFrontmatterSchema>;
export type MasteryDimension = (typeof MASTERY_DIMENSIONS)[number];
