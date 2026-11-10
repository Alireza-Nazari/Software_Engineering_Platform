/**
 * Island prop contracts — FINAL. The MDX wrappers in src/components/mdx/*.astro (foundation)
 * load lesson data at build time, render all Markdown to HTML, and hydrate these React
 * islands, which the owning teams replace IN PLACE:
 *
 *   src/components/runners/RunnableCell.tsx   RunnableCellIslandProps   owner: runners
 *   src/components/pyviz/PyViz.tsx            PyVizIslandProps          owner: pyviz
 *   src/components/review/Quiz.tsx            QuizIslandProps           owner: review
 *   src/components/review/Exercises.tsx       ExercisesIslandProps      owner: review
 *   src/components/review/Flashcards.tsx      FlashcardsIslandProps     owner: review
 *   src/components/data/MasteryChecklist.tsx  MasteryChecklistIslandProps owner: data
 *   src/components/data/LessonTracker.tsx     LessonSlotProps           owner: data
 *   src/components/data/LessonStatus.tsx      LessonSlotProps           owner: data
 *   src/components/data/LessonActions.tsx     LessonSlotProps           owner: data
 *
 * All HTML strings are trusted (generated at build time from repository content).
 * Owner: foundation.
 */
import type { ReactNode } from 'react';
import type { RunnableCellProps, PyVizProps } from './mdx';
import type { MasteryDimension } from '../lib/content/schema';

export interface RunnableCellIslandProps extends RunnableCellProps {
  /** Stable id within the page ("cell-3"), for verify-code and the playground "open in" link. */
  cellId: string;
  lessonId?: string;
  /** Server-rendered, syntax-highlighted code (static HTML) for first paint. */
  children?: ReactNode;
  /** URL prefix of the self-hosted runtimes: `${import.meta.env.BASE_URL}runtimes/`. */
  runtimeBase: string;
}

export interface PyVizIslandProps extends PyVizProps {
  vizId: string;
  runtimeBase: string;
}

export interface RenderedOption {
  id: string;
  html: string;
  correct: boolean;
  explanationHtml: string;
}

export interface RenderedQuestion {
  id: string;
  type: 'single' | 'multiple' | 'output' | 'true-false';
  promptHtml: string;
  /** Highlighted code block HTML (output questions, or code shown with the prompt). */
  codeHtml?: string;
  options?: RenderedOption[];
  /** true-false only. */
  answer?: boolean;
  explanationTrueHtml?: string;
  explanationFalseHtml?: string;
  concept?: string;
  misconception?: string;
  bloom?: string;
}

export interface QuizIslandProps {
  /** Lesson id, or "exam:<stage>:<kind>" for exams. */
  lessonId: string;
  title?: string;
  questions: RenderedQuestion[];
  source?: 'lesson' | 'exam' | 'entry' | 'interview';
}

export interface RenderedExercise {
  id: string;
  title: string;
  kind: 'conceptual' | 'code-reading' | 'debugging' | 'coding' | 'design';
  bloom: string;
  difficulty?: string;
  promptHtml: string;
  lang?: 'python' | 'sql' | 'ts';
  /** Raw starter / buggy code (editable). */
  starter?: string;
  starterHtml?: string;
  /** Raw solution and tests (hidden until requested; tests are run against learner code). */
  solution?: string;
  solutionHtml?: string;
  tests?: string;
  hintsHtml: string[];
  answerHtml?: string;
  explanationHtml?: string;
  rubric: string[];
}

export interface ExercisesIslandProps {
  lessonId: string;
  exercises: RenderedExercise[];
  runtimeBase: string;
}

export interface RenderedCard {
  /** "<lessonId>#<cardId>" — the FlashcardRecord id. */
  id: string;
  cardId: string;
  front: string;
  back: string;
  frontHtml: string;
  backHtml: string;
  fromKeyPoint: boolean;
}

export interface FlashcardsIslandProps {
  lessonId: string;
  cards: RenderedCard[];
}

export interface MasteryOutcome {
  /** "<dimension>:<index>" — stored in ProgressRecord.checklist. */
  key: string;
  dimension: MasteryDimension;
  html: string;
}

export interface MasteryChecklistIslandProps {
  lessonId: string;
  outcomes: MasteryOutcome[];
}

/** Props of the lesson-page slots owned by the data team. */
export interface LessonSlotProps {
  lessonId: string;
  title: string;
  code: string;
  stage: number;
  /** Content version (front matter `version`). */
  version: string;
  /** Section ids in order (h2), for progress tracking. */
  sections: { id: string; title: string }[];
  /** Number of quiz questions / exercises / cards, so status UI can show "3 of 5". */
  counts: { quiz: number; exercises: number; cards: number };
}
