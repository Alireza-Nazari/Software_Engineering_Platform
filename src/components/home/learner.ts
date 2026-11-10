/**
 * Browser-side loaders shared by the home islands: one IndexedDB read and one lesson-index
 * fetch per page, memoized so several islands on the dashboard share them.
 * Dexie is imported dynamically so pages ship it only when an island actually runs.
 * Owner: home.
 */
import { href } from '../../lib/paths';
import { decodeLessonIndex, type LessonIndex, type LessonIndexFile } from './lesson-index';
import type { LearnerSnapshot } from './model';

let snapshotPromise: Promise<LearnerSnapshot> | null = null;
let indexPromise: Promise<LessonIndex> | null = null;

const HEATMAP_DAYS = 7 * 27;

export function loadSnapshot(force = false): Promise<LearnerSnapshot> {
  if (force) snapshotPromise = null;
  snapshotPromise ??= (async () => {
    const dbm = await import('../../lib/db');
    const db = dbm.getDB();
    const now = Date.now();
    const from = dbm.localDay(now - HEATMAP_DAYS * 86_400_000);
    const [progress, quizAttempts, exerciseAttempts, flashcards, activity, milestones, newCardsPerDay, goalMinutes] = await Promise.all([
      db.progress.toArray(),
      db.quizAttempts.toArray(),
      db.exerciseAttempts.toArray(),
      db.flashcards.filter((c) => !c.deletedAt).toArray(),
      db.activity.where('date').aboveOrEqual(from).toArray(),
      db.milestones.toArray(),
      dbm.getSetting<number>('learning.newCardsPerDay'),
      dbm.getSetting<number>('learning.dailyGoalMinutes'),
    ]);
    return {
      now,
      progress,
      quizAttempts,
      exerciseAttempts,
      flashcards,
      activity,
      milestones,
      newCardsPerDay: Number(newCardsPerDay) || 20,
      goalMinutes: Number(goalMinutes) || 45,
    };
  })();
  snapshotPromise.catch(() => {
    snapshotPromise = null;
  });
  return snapshotPromise;
}

export function loadLessonIndex(): Promise<LessonIndex> {
  indexPromise ??= fetch(href('/curriculum/lessons.json'))
    .then((r) => {
      if (!r.ok) throw new Error(`lesson index: HTTP ${r.status}`);
      return r.json() as Promise<LessonIndexFile>;
    })
    .then(decodeLessonIndex);
  indexPromise.catch(() => {
    indexPromise = null;
  });
  return indexPromise;
}

/** Re-run `cb` when the learner returns to the tab or another page changed data. */
export function onLearnerDataMaybeChanged(cb: () => void): () => void {
  const vis = () => {
    if (document.visibilityState === 'visible') cb();
  };
  const show = (e: PageTransitionEvent) => {
    if (e.persisted) cb();
  };
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('pageshow', show);
  window.addEventListener('sea:data-change', cb);
  let bc: BroadcastChannel | null = null;
  try {
    bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel('sea:data-change') : null;
    bc?.addEventListener('message', cb);
  } catch {
    bc = null;
  }
  return () => {
    bc?.close();
    document.removeEventListener('visibilitychange', vis);
    window.removeEventListener('pageshow', show);
    window.removeEventListener('sea:data-change', cb);
  };
}
