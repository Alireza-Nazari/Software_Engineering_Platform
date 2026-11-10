/**
 * Exercise rules (SPEC 4.2 §13): progressive hints, solutions only after an attempt, and the
 * evidence each action produces. Pure. OWNER: review.
 */
import type { ExerciseAttemptRecord } from '../db/schema';

export type ExerciseKind = 'conceptual' | 'code-reading' | 'debugging' | 'coding' | 'design';

/** Coding and debugging exercises with tests are graded automatically; the rest are self-assessed. */
export function isAutoGraded(e: { kind: ExerciseKind; tests?: string; lang?: string }): boolean {
  return (e.kind === 'coding' || e.kind === 'debugging') && !!e.tests && e.lang === 'python';
}

export function usesEditor(e: { kind: ExerciseKind; tests?: string }): boolean {
  return (e.kind === 'coding' || e.kind === 'debugging') && !!e.tests;
}

/** Self-assessment of an open answer against the model answer and rubric. */
export type SelfGrade = 'got-it' | 'partly' | 'missed';

export const SELF_GRADE_LABELS: Record<SelfGrade, string> = {
  'got-it': 'I got it',
  partly: 'Partly',
  missed: 'I missed it',
};

/** Only a full match counts as passed evidence; "partly" is recorded but does not pass. */
export function selfGradePassed(g: SelfGrade): boolean {
  return g === 'got-it';
}

export interface ExerciseStatus {
  attempted: boolean;
  passed: boolean;
  attempts: number;
  lastAt: number | null;
  bestHintsUsed: number | null;
  revealedSolution: boolean;
}

export function exerciseStatus(attempts: Pick<ExerciseAttemptRecord, 'passed' | 'at' | 'hintsUsed' | 'revealedSolution'>[]): ExerciseStatus {
  if (!attempts.length) return { attempted: false, passed: false, attempts: 0, lastAt: null, bestHintsUsed: null, revealedSolution: false };
  const passed = attempts.filter((a) => a.passed);
  return {
    attempted: true,
    passed: passed.length > 0,
    attempts: attempts.length,
    lastAt: Math.max(...attempts.map((a) => a.at)),
    bestHintsUsed: passed.length ? Math.min(...passed.map((a) => a.hintsUsed)) : null,
    revealedSolution: attempts.some((a) => a.revealedSolution),
  };
}

/**
 * Whether the solution / model answer may be shown. SPEC: "answers stay hidden until the
 * learner attempts the exercise". An attempt is a test run, a submitted answer, or a
 * previous attempt stored in the database.
 */
export function canReveal(s: { attemptedNow: boolean; storedAttempts: number }): boolean {
  return s.attemptedNow || s.storedAttempts > 0;
}

/** Text for the hint button: "Show hint 2 of 3". */
export function hintLabel(shown: number, total: number): string {
  return shown === 0 ? `Show a hint (${total} available)` : `Show hint ${shown + 1} of ${total}`;
}
