/**
 * Spaced-repetition types shared by the pure SRS modules, the store and the review UI.
 * OWNER: review. Database record shapes live in src/lib/db/schema.ts (FlashcardRecord,
 * ReviewRecord, FsrsState); this file adds what the review engine needs on top.
 */
import type { FlashcardRecord, FsrsState, ReviewRating } from '../db/schema';

export type { FlashcardRecord, FsrsState, ReviewRating };

/** Again / Hard / Good / Easy (the four FSRS grades). */
export const GRADES = [1, 2, 3, 4] as const satisfies readonly ReviewRating[];

export const GRADE_LABELS: Record<ReviewRating, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };
/** One-line meaning of each grade, shown as a tooltip and in the help sheet. */
export const GRADE_HINTS: Record<ReviewRating, string> = {
  1: 'Forgot it, or got it wrong. The card comes back soon.',
  2: 'Recalled it, but with real effort.',
  3: 'Recalled it after a moment of thought.',
  4: 'Recalled it instantly. The interval grows faster.',
};

/** FSRS card states (ts-fsrs `State`). */
export const STATE_LABELS: Record<FsrsState['state'], string> = { 0: 'New', 1: 'Learning', 2: 'Review', 3: 'Relearning' };

/** Learner-tunable scheduling preferences (settings table; defaults in SETTING_DEFAULTS). */
export interface ReviewSettings {
  newCardsPerDay: number;
  maxReviewsPerDay: number;
  /** 0.7–0.97: target probability of recall when a card comes due. */
  desiredRetention: number;
  /** Add the cards of every lesson the learner opens to the deck automatically. */
  autoAddCards: boolean;
}

export const DEFAULT_REVIEW_SETTINGS: ReviewSettings = {
  newCardsPerDay: 20,
  maxReviewsPerDay: 200,
  desiredRetention: 0.9,
  autoAddCards: true,
};

/** A lesson card as published at build time in /review/deck.json (lesson content, not learner data). */
export interface DeckCard {
  /** "<lessonId>#<cardId>" — the FlashcardRecord id. */
  id: string;
  cardId: string;
  front: string;
  back: string;
  frontHtml: string;
  backHtml: string;
  fromKeyPoint: boolean;
}

export interface DeckLesson {
  lessonId: string;
  code: string;
  title: string;
  stage: number;
  href: string;
  /** Lesson content version: card text changes are picked up when it changes. */
  version: string;
  cards: DeckCard[];
}

/** /review/deck.json */
export interface DeckFile {
  format: 'se-academy-deck';
  generatedAt: string;
  lessons: DeckLesson[];
}

/** Minimal seed used to create or refresh a lesson card in the learner's deck. */
export interface CardSeed {
  id: string;
  lessonId: string;
  front: string;
  back: string;
  tags: string[];
}

/** Result of grading a card, kept in memory so the learner can undo it. */
export interface GradeUndo {
  before: FlashcardRecord;
  reviewLogId: number;
  evidenceIds: number[];
}
