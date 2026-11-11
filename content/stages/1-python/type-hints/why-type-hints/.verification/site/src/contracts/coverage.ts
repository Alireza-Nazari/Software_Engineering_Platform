/**
 * Shape of coverage/coverage.json, written by scripts/check-coverage.mjs (prebuild hook) and
 * read at build time by the /coverage page (home) and stage pages. Owner: foundation.
 */
export interface StageCoverage {
  stage: number;
  title: string;
  provisional: boolean;
  items: { total: number; awareness: number; covered: number };
  lessons: { planned: number; complete: number; draft: number; missing: number };
  minutes: { planned: number; complete: number };
  assets: { diagrams: number; exercises: number; quizzes: number; codeBlocks: number; codeVerified: number; lessonsWithoutDiagram: number; lessonsWithoutQuiz: number; lessonsWithoutExercises: number };
  references: { total: number; verified: number; awaiting: number };
  lint: { errors: number; warnings: number };
}

export interface LessonCoverage {
  id: string;
  stage: number;
  status: 'missing' | 'draft' | 'complete';
  /** Complete AND passes the linter: only these count toward coverage. */
  counted: boolean;
  items: number;
  diagrams: number;
  exercises: number;
  quiz: number;
  codeBlocks: number;
  words: number;
  errors: string[];
  warnings: string[];
}

export interface CoverageReport {
  generated: string;
  syllabusSha256: string;
  overall: StageCoverage['items'] & { lessonsPlanned: number; lessonsComplete: number; lessonsDraft: number; percent: number };
  stages: StageCoverage[];
  lessons: LessonCoverage[];
  /** Structural problems (unassigned records, orphan lesson files). Non-empty => the checker fails. */
  errors: string[];
}
