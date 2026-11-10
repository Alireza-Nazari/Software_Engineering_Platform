/**
 * Progress service: gathers a lesson's evidence from the store, runs the pure mastery engine
 * and caches the level on the progress row. Also time-on-task, reading position, "done
 * reading" marks and the activity statistics (streaks, weekly minutes, heatmap).
 * Browser-only (IndexedDB). Owner: data.
 */
import { MASTERY_LEVELS, type MasteryLevel } from '../../contracts/lesson';
import { computeMastery, type MasteryInput, type MasteryResult } from '../mastery';
import { emitDataChange, getDB, localDay, now, bumpActivity, getSetting } from '../db';
import type { ActivityRecord, EvidenceRecord, ProgressRecord } from '../db/schema';
import { activityStats, type ActivityStats } from './stats';

export { activityStats, type ActivityStats } from './stats';

/** What the lesson contains, as recorded in the most recent "opened" / "checklist" evidence. */
export interface LessonShape {
  quiz?: number;
  exercises?: number;
  cards?: number;
  outcomes?: number;
  minutes?: number;
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

/** Collect every input the mastery engine needs for one lesson. */
export async function gatherMasteryInput(lessonId: string): Promise<MasteryInput> {
  const db = getDB();
  const [progress, evidence, quizzes, exercises, reviews] = await Promise.all([
    db.progress.get(lessonId),
    db.evidence.where('lessonId').equals(lessonId).toArray(),
    db.quizAttempts.where('lessonId').equals(lessonId).toArray(),
    db.exerciseAttempts.where('lessonId').equals(lessonId).toArray(),
    db.reviews.where('lessonId').equals(lessonId).toArray(),
  ]);
  return buildMasteryInput(lessonId, { progress, evidence, quizzes, exercises, reviews });
}

/** Pure part of gathering, exported for tests. */
export function buildMasteryInput(
  _lessonId: string,
  src: {
    progress?: ProgressRecord;
    evidence: EvidenceRecord[];
    quizzes: { source: string; score: number; finishedAt: number }[];
    exercises: { exerciseId: string; passed: boolean; at: number }[];
    reviews: { reviewedAt: number; rating: 1 | 2 | 3 | 4; cardId: string; state: number }[];
  },
): MasteryInput {
  const ev = [...src.evidence].sort((a, b) => a.at - b.at);
  const shape: LessonShape = {};
  for (const e of ev) {
    if (e.kind === 'opened' && e.meta) {
      shape.quiz = num(e.meta.quiz) ?? shape.quiz;
      shape.exercises = num(e.meta.exercises) ?? shape.exercises;
      shape.cards = num(e.meta.cards) ?? shape.cards;
      shape.minutes = num(e.meta.minutes) ?? shape.minutes;
    }
    if (e.kind === 'checklist' && e.meta) shape.outcomes = num(e.meta.total) ?? shape.outcomes;
  }

  // Quiz scores: prefer the attempt table; fall back to quiz evidence (other writers).
  const lessonQuizzes = src.quizzes.filter((q) => q.source === 'lesson' || q.source === undefined).sort((a, b) => a.finishedAt - b.finishedAt);
  const quizScores = lessonQuizzes.length ? lessonQuizzes.map((q) => q.score) : ev.filter((e) => e.kind === 'quiz').map((e) => e.value);

  // Exercises: attempt table, plus evidence entries that carry an exerciseId not in the table.
  const exercises = [...src.exercises];
  if (!exercises.length)
    for (const e of ev) if (e.kind === 'exercise') exercises.push({ exerciseId: String(e.meta?.exerciseId ?? `ev-${e.id ?? e.at}`), passed: e.value >= 1, at: e.at });

  // Reviews: review log, deduplicated with "review" evidence (cardId + timestamp).
  const reviews: MasteryInput['reviews'] = src.reviews.map((r) => ({ at: r.reviewedAt, rating: r.rating, cardId: r.cardId }));
  const seen = new Set(reviews.map((r) => `${r.cardId}@${r.at}`));
  for (const e of ev)
    if (e.kind === 'review') {
      const key = `${String(e.meta?.cardId ?? '')}@${e.at}`;
      if (seen.has(key)) continue;
      const rating = Math.min(4, Math.max(1, Math.round(e.value))) as 1 | 2 | 3 | 4;
      reviews.push({ at: e.at, rating, cardId: e.meta?.cardId ? String(e.meta.cardId) : undefined });
    }
  // An Again rating only counts as a lapse when the card was already in review (state 2).
  const againNotLapse = new Set(src.reviews.filter((r) => r.rating === 1 && r.state !== 2).map((r) => `${r.cardId}@${r.reviewedAt}`));
  const reviewsForEngine = reviews.filter((r) => !(r.rating === 1 && againNotLapse.has(`${r.cardId}@${r.at}`)));

  const checklist = src.progress?.checklist ?? {};
  const minutesFromRow = (src.progress?.timeOnTaskMs ?? 0) / 60_000;
  const minutesFromEv = ev.filter((e) => e.kind === 'time').reduce((s, e) => s + e.value, 0);

  return {
    opened: !!src.progress || ev.some((e) => e.kind === 'opened'),
    minutes: Math.max(minutesFromRow, minutesFromEv),
    estimatedMinutes: shape.minutes,
    quizScores,
    exercises,
    exerciseCount: shape.exercises,
    quizCount: shape.quiz,
    checklistChecked: Object.values(checklist).filter(Boolean).length,
    checklistTotal: shape.outcomes,
    reviews: reviewsForEngine,
    lapses: ev.filter((e) => e.kind === 'lapse').map((e) => e.at),
    exam: ev.filter((e) => e.kind === 'exam').map((e) => ({ at: e.at, correct: e.value >= 1, questionId: e.meta?.questionId ? String(e.meta.questionId) : undefined })),
  };
}

/** Compute mastery for one lesson (does not write). */
export async function getMastery(lessonId: string): Promise<MasteryResult> {
  return computeMastery(await gatherMasteryInput(lessonId), now());
}

/** Recompute and cache the level on the progress row. Returns the fresh result. */
export async function recomputeLesson(lessonId: string): Promise<MasteryResult> {
  const result = await getMastery(lessonId);
  const db = getDB();
  const prev = await db.progress.get(lessonId);
  const t = now();
  if (prev) {
    if (prev.level !== result.level) {
      await db.progress.put({ ...prev, level: result.level, levelComputedAt: t, updatedAt: t });
      emitDataChange({ table: 'progress', lessonId });
    }
  } else if (result.level !== 'none') {
    // Evidence arrived without an "opened" row (e.g. a review on /review/): create the row.
    await db.progress.put({
      lessonId, firstOpenedAt: t, lastOpenedAt: t, timeOnTaskMs: 0, maxScroll: 0, sectionsSeen: [],
      checklist: {}, level: result.level, levelComputedAt: t, updatedAt: t,
    });
    emitDataChange({ table: 'progress', lessonId });
  }
  return result;
}

/** Recompute every lesson with a progress row or evidence (after an import). */
export async function recomputeAll(onProgress?: (done: number, total: number) => void): Promise<number> {
  const db = getDB();
  const ids = new Set<string>([...(await db.progress.toCollection().primaryKeys()), ...((await db.evidence.orderBy('lessonId').uniqueKeys()) as string[])]);
  const list = [...ids].filter((id) => !id.startsWith('exam:'));
  let i = 0;
  for (const id of list) {
    await recomputeLesson(id);
    onProgress?.(++i, list.length);
  }
  return list.length;
}

/** Map of lesson id → cached level for every lesson the learner touched. */
export async function getAllLevels(): Promise<Record<string, MasteryLevel>> {
  const rows = await getDB().progress.toArray();
  const out: Record<string, MasteryLevel> = {};
  for (const r of rows) out[r.lessonId] = (MASTERY_LEVELS as readonly string[]).includes(r.level) ? r.level : 'introduced';
  return out;
}

// ------------------------------------------------------------------ reading position + time

/** Add active minutes to a lesson (evidence + progress row + daily activity). */
export async function addTimeOnTask(lessonId: string, minutes: number): Promise<void> {
  if (!(minutes > 0)) return;
  const db = getDB();
  const t = now();
  await db.transaction('rw', db.progress, db.evidence, db.activity, async () => {
    await db.evidence.add({ lessonId, kind: 'time', value: minutes, at: t });
    const p = await db.progress.get(lessonId);
    if (p) await db.progress.put({ ...p, timeOnTaskMs: p.timeOnTaskMs + minutes * 60_000, updatedAt: t });
    await bumpActivity({ minutes });
  });
  emitDataChange({ table: 'activity', lessonId });
  await recomputeLesson(lessonId);
}

/** Merge reading position: furthest scroll and newly seen sections. No-op if unchanged. */
export async function updateReading(lessonId: string, patch: { maxScroll?: number; sections?: string[] }): Promise<void> {
  const db = getDB();
  const p = await db.progress.get(lessonId);
  if (!p) return;
  const maxScroll = Math.max(p.maxScroll, Math.min(1, patch.maxScroll ?? 0));
  const set = new Set(p.sectionsSeen);
  const before = set.size;
  for (const s of patch.sections ?? []) set.add(s);
  if (maxScroll === p.maxScroll && set.size === before) return;
  await db.progress.put({ ...p, maxScroll, sectionsSeen: [...set], updatedAt: now() });
}

/** Mark (or unmark) a lesson as "done reading". This is NOT mastery and never raises it. */
export async function setMarkedDone(lessonId: string, done: boolean): Promise<void> {
  const db = getDB();
  const p = await db.progress.get(lessonId);
  const t = now();
  if (!p) return;
  const next: ProgressRecord = { ...p, updatedAt: t };
  if (done) next.markedDoneAt = t;
  else delete next.markedDoneAt;
  await db.progress.put(next);
  emitDataChange({ table: 'progress', lessonId });
}

/** The most recently opened lesson ("continue where you left off"). */
export async function getLastOpened(): Promise<ProgressRecord | undefined> {
  return getDB().progress.orderBy('lastOpenedAt').last();
}

// ------------------------------------------------------------------ activity

/** Activity rows for the last `days` days plus streak / weekly statistics and the daily goal. */
export async function getActivitySummary(days = 182): Promise<ActivityStats & { goalMinutes: number; rows: ActivityRecord[] }> {
  const db = getDB();
  const from = localDay(now() - (days - 1) * 86_400_000);
  const rows = await db.activity.where('date').aboveOrEqual(from).toArray();
  const goalMinutes = Number(await getSetting<number>('learning.dailyGoalMinutes')) || 45;
  return { ...activityStats(rows, now(), goalMinutes), goalMinutes, rows };
}
