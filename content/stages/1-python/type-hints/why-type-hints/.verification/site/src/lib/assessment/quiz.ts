/**
 * Quiz grading (SPEC 4.2 §14, 10.1) — pure functions shared by the Quiz island, the topic
 * quizzes, the stage exams and the mastery report. OWNER: review.
 *
 * Composite quizzes (topic quizzes, exams) prefix question ids with the lesson they test:
 * "<lessonId>::<questionId>". Exam questions may instead name the lesson in `concept`.
 */
import type { QuizAnswer } from '../db/schema';

export interface GradableOption {
  id: string;
  correct: boolean;
}

export interface GradableQuestion {
  id: string;
  type: 'single' | 'multiple' | 'output' | 'true-false';
  options?: GradableOption[];
  answer?: boolean;
  concept?: string;
  misconception?: string;
}

export type Answer = string[] | boolean | undefined;

/** Thresholds from SPEC 10.1 (Practiced >= 60 %, Proficient >= 80 %). */
export const PRACTICED_SCORE = 0.6;
export const PROFICIENT_SCORE = 0.8;

export function isAnswered(q: GradableQuestion, a: Answer): boolean {
  if (q.type === 'true-false') return typeof a === 'boolean';
  return Array.isArray(a) && a.length > 0;
}

export function isCorrect(q: GradableQuestion, a: Answer): boolean {
  if (q.type === 'true-false') return typeof a === 'boolean' && a === q.answer;
  if (!Array.isArray(a)) return false;
  const chosen = new Set(a);
  const correct = (q.options ?? []).filter((o) => o.correct).map((o) => o.id);
  return correct.length > 0 && chosen.size === correct.length && correct.every((id) => chosen.has(id));
}

export interface QuizScore {
  correct: number;
  total: number;
  /** 0..1 (0 for an empty quiz). */
  ratio: number;
}

export function scoreQuiz(questions: GradableQuestion[], answers: Record<string, Answer>): QuizScore {
  const correct = questions.filter((q) => isCorrect(q, answers[q.id])).length;
  return { correct, total: questions.length, ratio: questions.length ? correct / questions.length : 0 };
}

export function toQuizAnswers(questions: GradableQuestion[], answers: Record<string, Answer>): QuizAnswer[] {
  return questions.map((q) => {
    const a = answers[q.id];
    const out: QuizAnswer = { questionId: q.id, chosen: typeof a === 'boolean' ? a : (a ?? []), correct: isCorrect(q, a) };
    if (q.concept) out.concept = q.concept;
    if (q.misconception) out.misconception = q.misconception;
    return out;
  });
}

export type ScoreBand = 'proficient' | 'practiced' | 'learning';

export function scoreBand(ratio: number): ScoreBand {
  if (ratio >= PROFICIENT_SCORE) return 'proficient';
  if (ratio >= PRACTICED_SCORE) return 'practiced';
  return 'learning';
}

// ------------------------------------------------------------------ composite quizzes

const LESSON_ID = /^s\d\/[a-z0-9-]+\/[a-z0-9-]+$/;

export function compositeId(lessonId: string, questionId: string): string {
  return `${lessonId}::${questionId}`;
}

/** The lesson a question tests, if it can be told from its id or concept. */
export function lessonOfQuestion(q: { id: string; concept?: string }): string | undefined {
  const i = q.id.indexOf('::');
  if (i > 0 && LESSON_ID.test(q.id.slice(0, i))) return q.id.slice(0, i);
  if (q.concept && LESSON_ID.test(q.concept)) return q.concept;
  return undefined;
}

/** Per-lesson score inside a composite quiz. */
export function breakdownByLesson(questions: GradableQuestion[], answers: Record<string, Answer>): Map<string, QuizScore> {
  const out = new Map<string, QuizScore>();
  for (const q of questions) {
    const lessonId = lessonOfQuestion(q);
    if (!lessonId) continue;
    const s = out.get(lessonId) ?? { correct: 0, total: 0, ratio: 0 };
    s.total++;
    if (isCorrect(q, answers[q.id])) s.correct++;
    s.ratio = s.correct / s.total;
    out.set(lessonId, s);
  }
  return out;
}

// ------------------------------------------------------------------ option order

/** 32-bit FNV-1a hash of a string. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Mulberry32 PRNG: deterministic numbers in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates with a seeded PRNG. Never mutates `items`. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const rand = seededRandom(hashString(seed));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Option order for one attempt. Attempt 0 keeps the authored order (authors vary the correct
 * position, and the first read should match the printed lesson); later attempts shuffle with a
 * seed of question id + attempt, so a retry tests recall of the idea, not of a position.
 * Options whose text refers to other options ("all of the above") stay last.
 */
export function optionOrder<T extends { id: string; text?: string; html?: string }>(options: readonly T[], questionId: string, attempt: number): T[] {
  if (attempt <= 0 || options.length < 3) return [...options];
  const pinned = (o: T) => /\b(all|none|both|neither) of (the )?(above|these)\b/i.test(o.text ?? o.html ?? '');
  const free = options.filter((o) => !pinned(o));
  return [...seededShuffle(free, `${questionId}:${attempt}`), ...options.filter(pinned)];
}
