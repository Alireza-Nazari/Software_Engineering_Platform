/**
 * FSRS scheduling as a pure module over ts-fsrs 6 (SPEC 10.2). No I/O, no clock: every call
 * receives `now`. The learner database stores FsrsState (snake_case, epoch ms); ts-fsrs works
 * with its own card shape (camelCase, Dates), so this module converts at the boundary.
 *
 * Model: FSRS-6 (its card fields match FsrsState exactly), learning steps 1m/10m, relearning
 * 10m, deterministic fuzz seeded by card id + reps (so tests and undo are reproducible).
 * OWNER: review.
 */
import { DefaultScheduler } from 'ts-fsrs';
import type { FsrsState, ReviewRating } from '../db/schema';

export interface SchedulerOptions {
  desiredRetention?: number;
  maximumInterval?: number;
  enableFuzz?: boolean;
  learningSteps?: `${number}${'m' | 'h' | 'd'}`[];
  relearningSteps?: `${number}${'m' | 'h' | 'd'}`[];
}

/** The log entry a review produces (ReviewRecord minus ids/lesson). State fields are BEFORE the review. */
export interface ReviewLogEntry {
  rating: ReviewRating;
  state: FsrsState['state'];
  due: number;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reviewedAt: number;
}

export interface ReviewOutcome {
  next: FsrsState;
  log: ReviewLogEntry;
}

export interface IntervalPreview {
  rating: ReviewRating;
  due: number;
  /** Milliseconds from `now` until the card is due again. */
  intervalMs: number;
  state: FsrsState['state'];
}

/** ts-fsrs 6 card (FSRS-6 default scheduler). */
interface LibCard {
  cardId: string;
  stability: number;
  difficulty: number;
  state: number;
  scheduleStatus: 'new' | 'learning' | 'review';
  dueAt: Date;
  lastReviewAt: Date | null;
  reps: number;
  lapses: number;
  scheduledDays: number;
  learningStep: number;
}

/** The subset of the ts-fsrs scheduler this module uses (its generic types are very deep). */
interface LibScheduler {
  review(input: { card: LibCard; grade: number; now: Date }): { card: LibCard };
  preview(input: { card: LibCard; now: Date }): Iterable<{ grade: number; card: LibCard }>;
  forget(input: { card: LibCard; now: Date }): LibCard;
  model: { forgettingCurve(memory: { stability: number; difficulty: number }, elapsedDays: number): number };
}

const STATUS: Record<FsrsState['state'], LibCard['scheduleStatus']> = { 0: 'new', 1: 'learning', 2: 'review', 3: 'learning' };
const DAY_MS = 86_400_000;

export const DEFAULT_SCHEDULER_OPTIONS: Required<SchedulerOptions> = {
  desiredRetention: 0.9,
  maximumInterval: 36_500,
  enableFuzz: true,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
};

/** A brand-new card, due immediately. */
export function newCardState(now: number): FsrsState {
  return { due: now, stability: 0, difficulty: 0, scheduled_days: 0, learning_steps: 0, reps: 0, lapses: 0, state: 0 };
}

export function toLibCard(cardId: string, s: FsrsState): LibCard {
  return {
    cardId,
    stability: s.stability,
    difficulty: s.difficulty,
    state: s.state,
    scheduleStatus: STATUS[s.state] ?? 'new',
    dueAt: new Date(s.due),
    lastReviewAt: s.last_review ? new Date(s.last_review) : null,
    reps: s.reps,
    lapses: s.lapses,
    scheduledDays: s.scheduled_days,
    learningStep: s.learning_steps,
  };
}

export function fromLibCard(c: LibCard): FsrsState {
  const out: FsrsState = {
    due: c.dueAt.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduledDays,
    learning_steps: c.learningStep,
    reps: c.reps,
    lapses: c.lapses,
    state: clampState(c.state),
  };
  if (c.lastReviewAt) out.last_review = c.lastReviewAt.getTime();
  return out;
}

function clampState(n: number): FsrsState['state'] {
  return n === 1 || n === 2 || n === 3 ? n : 0;
}

export class Srs {
  readonly options: Required<SchedulerOptions>;
  private readonly lib: LibScheduler;

  constructor(lib: LibScheduler, options: Required<SchedulerOptions>) {
    this.lib = lib;
    this.options = options;
  }

  /** Grades a card. Never mutates `state`. */
  review(cardId: string, state: FsrsState, rating: ReviewRating, now: number): ReviewOutcome {
    const { card } = this.lib.review({ card: toLibCard(cardId, state), grade: rating, now: new Date(now) });
    return {
      next: fromLibCard(card),
      log: {
        rating,
        state: state.state,
        due: state.due,
        stability: state.stability,
        difficulty: state.difficulty,
        scheduled_days: state.scheduled_days,
        learning_steps: state.learning_steps,
        reviewedAt: now,
      },
    };
  }

  /** What each grade would do, for the labels under the grading buttons. */
  preview(cardId: string, state: FsrsState, now: number): Record<ReviewRating, IntervalPreview> {
    const out = {} as Record<ReviewRating, IntervalPreview>;
    for (const item of this.lib.preview({ card: toLibCard(cardId, state), now: new Date(now) })) {
      const rating = item.grade as ReviewRating;
      if (rating < 1 || rating > 4) continue;
      const due = item.card.dueAt.getTime();
      out[rating] = { rating, due, intervalMs: Math.max(0, due - now), state: clampState(item.card.state) };
    }
    return out;
  }

  /** Resets a card to New (learner chose "Reset progress"). */
  forget(cardId: string, state: FsrsState, now: number): FsrsState {
    return fromLibCard(this.lib.forget({ card: toLibCard(cardId, state), now: new Date(now) }));
  }

  /** Estimated probability of recall at `now` (0..1); 1 for cards never reviewed. */
  retrievability(state: FsrsState, now: number): number {
    if (state.state === 0 || !state.last_review || state.stability <= 0) return 1;
    const elapsed = Math.max(0, (now - state.last_review) / DAY_MS);
    const r = this.lib.model.forgettingCurve({ stability: state.stability, difficulty: state.difficulty }, elapsed);
    return Number.isFinite(r) ? Math.min(1, Math.max(0, r)) : 1;
  }
}

/** Creates a scheduler. Async because ts-fsrs loads the model lazily. */
export async function createSrs(options: SchedulerOptions = {}): Promise<Srs> {
  const opts: Required<SchedulerOptions> = { ...DEFAULT_SCHEDULER_OPTIONS, ...stripUndefined(options) };
  opts.desiredRetention = clampRetention(opts.desiredRetention);
  const lib = (await DefaultScheduler({
    version: 'FSRS-6',
    desiredRetention: opts.desiredRetention,
    maximumInterval: opts.maximumInterval,
    enableFuzz: opts.enableFuzz,
    learningSteps: opts.learningSteps,
    relearningSteps: opts.relearningSteps,
  })) as unknown as LibScheduler;
  return new Srs(lib, opts);
}

export function clampRetention(r: number): number {
  if (!Number.isFinite(r)) return DEFAULT_SCHEDULER_OPTIONS.desiredRetention;
  return Math.min(0.97, Math.max(0.7, r));
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}
