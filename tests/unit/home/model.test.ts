import { describe, expect, it } from 'vitest';
import { decodeLessonIndex, encodeLessonIndex, type EncodableLesson } from '../../../src/components/home/lesson-index';
import {
  activitySummary,
  countLevels,
  describeWeakness,
  dueSummary,
  formatPercent,
  isNewLearner,
  nextLesson,
  recommend,
  weakSignals,
  type LearnerSnapshot,
} from '../../../src/components/home/model';
import type { FlashcardRecord, ProgressRecord, QuizAttemptRecord } from '../../../src/lib/db/schema';

const NOW = new Date(2026, 10, 10, 12).getTime();
const DAY = 86_400_000;

const raw: EncodableLesson[] = [
  { id: 's0/shell/a', code: '0.01.01', title: 'A', stage: 0, moduleTitle: 'Shell', minutes: 30, prerequisites: [] },
  { id: 's1/basics/b', code: '1.01.01', title: 'B', stage: 1, moduleTitle: 'Basics', minutes: 40, prerequisites: ['s0/shell/a'] },
  { id: 's1/basics/c', code: '1.01.02', title: 'C', stage: 1, moduleTitle: 'Basics', minutes: 50, prerequisites: ['s1/basics/b'] },
  { id: 's1/basics/d', code: '1.01.03', title: 'D', stage: 1, moduleTitle: 'Basics', minutes: 20, prerequisites: ['s1/basics/c'] },
];
const index = decodeLessonIndex(
  encodeLessonIndex(
    [
      { n: 0, dir: '0-environment', title: 'Environment' },
      { n: 1, dir: '1-python', title: 'Python' },
    ],
    raw,
    new Map([['s1/basics/c', 'complete' as const]]),
  ),
);

function progress(lessonId: string, level: ProgressRecord['level'], lastOpenedAt = NOW - DAY): ProgressRecord {
  return { lessonId, firstOpenedAt: lastOpenedAt, lastOpenedAt, timeOnTaskMs: 0, maxScroll: 0, sectionsSeen: [], checklist: {}, level, levelComputedAt: lastOpenedAt, updatedAt: lastOpenedAt };
}
function card(id: string, lessonId: string, state: 0 | 1 | 2 | 3, due: number, lapses = 0): FlashcardRecord {
  return {
    id,
    lessonId,
    source: 'lesson',
    front: 'f',
    back: 'b',
    tags: [],
    edited: false,
    suspended: false,
    due,
    fsrs: { due, stability: 1, difficulty: 5, scheduled_days: 1, learning_steps: 0, reps: state ? 2 : 0, lapses, state },
    createdAt: 0,
    updatedAt: 0,
  };
}
function snap(p: Partial<LearnerSnapshot> = {}): LearnerSnapshot {
  return { now: NOW, progress: [], quizAttempts: [], exerciseAttempts: [], flashcards: [], activity: [], milestones: [], newCardsPerDay: 20, goalMinutes: 45, ...p };
}

describe('lesson index', () => {
  it('round-trips ids, prerequisites, written flags and paths', () => {
    const c = index.byId.get('s1/basics/c')!;
    expect(c.prerequisites).toEqual(['s1/basics/b']);
    expect(c.written).toBe(2);
    expect(c.path).toBe('/learn/1-python/basics/c/');
    expect(index.byId.get('s0/shell/a')!.written).toBe(0);
  });
});

describe('mastery-weighted progress', () => {
  it('counts levels and weights them', () => {
    const levels = new Map([
      ['s1/basics/b', 'mastered' as const],
      ['s1/basics/c', 'practiced' as const],
    ]);
    const c = countLevels(['s1/basics/b', 's1/basics/c', 's1/basics/d'], levels);
    expect(c.counts.mastered).toBe(1);
    expect(c.counts.none).toBe(1);
    expect(c.score).toBeCloseTo((1 + 0.5) / 3);
  });
  it('formats small percentages with a decimal', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(0.004)).toBe('0.4%');
    expect(formatPercent(0.456)).toBe('46%');
  });
});

describe('new learner detection', () => {
  it('is new with an empty database, not after opening a lesson', () => {
    expect(isNewLearner(snap())).toBe(true);
    expect(isNewLearner(snap({ progress: [progress('s0/shell/a', 'introduced')] }))).toBe(false);
  });
});

describe('due summary', () => {
  it('counts due review cards, caps new cards and buckets the next 7 days', () => {
    const cards = [card('1', 's1/basics/b', 2, NOW - DAY), card('2', 's1/basics/b', 2, NOW + 2 * DAY), card('3', 's1/basics/c', 0, NOW), card('4', 's1/basics/c', 0, NOW)];
    const d = dueSummary(cards, NOW, 1);
    expect(d.due).toBe(1);
    expect(d.fresh).toBe(1);
    expect(d.upcoming.reduce((a, b) => a + b, 0)).toBe(1);
    expect(d.lessonsDue).toEqual(['s1/basics/b']);
  });
});

describe('weak topics', () => {
  const attempt = (lessonId: string, finishedAt: number, wrong: number, concept = 'aliasing'): QuizAttemptRecord => ({
    lessonId,
    source: 'lesson',
    score: 1 - wrong / 5,
    startedAt: finishedAt - 1000,
    finishedAt,
    answers: Array.from({ length: 5 }, (_, i) => ({ questionId: `q${i}`, chosen: ['a'], correct: i >= wrong, concept })),
  });
  it('uses only the latest quiz attempt and adds lapses', () => {
    const w = weakSignals(snap({ quizAttempts: [attempt('s1/basics/b', NOW - 2 * DAY, 4), attempt('s1/basics/b', NOW - DAY, 3)], flashcards: [card('x', 's1/basics/b', 2, NOW, 2)] }));
    expect(w).toHaveLength(1);
    expect(w[0]!.missed).toBe(3);
    expect(w[0]!.lapses).toBe(2);
    expect(describeWeakness(w[0]!)).toBe('missed 3 questions on aliasing · 2 card lapses');
  });
  it('drops a lesson whose latest attempt is clean', () => {
    expect(weakSignals(snap({ quizAttempts: [attempt('s1/basics/b', NOW - 2 * DAY, 4), attempt('s1/basics/b', NOW - DAY, 0)] }))).toHaveLength(0);
  });
  it('counts exercises whose latest attempt fails', () => {
    const ex = (passed: boolean, at: number) => ({ lessonId: 's1/basics/c', exerciseId: 'e1', passed, hintsUsed: 0, revealedSolution: false, at });
    expect(weakSignals(snap({ exerciseAttempts: [ex(false, 1), ex(true, 2)] }))).toHaveLength(0);
    const w = weakSignals(snap({ exerciseAttempts: [ex(false, 1), ex(false, 2), { ...ex(false, 3), exerciseId: 'e2' }] }));
    expect(w[0]!.failedExercises).toBe(2);
  });
});

describe('recommendations', () => {
  it('starts a new learner at the first lesson and offers a finished one', () => {
    const r = recommend({ index, snapshot: snap() });
    expect(r.map((x) => x.kind)).toEqual(['start', 'start']);
    expect(r[0]!.lessonId).toBe('s0/shell/a');
    expect(r[1]!.lessonId).toBe('s1/basics/c');
  });

  it('orders review, weak prerequisite, continue and next, each with a reason', () => {
    const wrong: QuizAttemptRecord = {
      lessonId: 's1/basics/b',
      source: 'lesson',
      score: 0.4,
      startedAt: 0,
      finishedAt: NOW - DAY,
      answers: [0, 1, 2].map((i) => ({ questionId: `q${i}`, chosen: ['a'], correct: false, concept: 'aliasing' })),
    };
    const r = recommend({
      index,
      snapshot: snap({
        progress: [progress('s1/basics/b', 'learning', NOW - 3 * DAY), progress('s1/basics/c', 'learning', NOW - DAY)],
        quizAttempts: [wrong],
        flashcards: [card('1', 's1/basics/b', 2, NOW - DAY)],
      }),
    });
    expect(r.map((x) => x.kind)).toEqual(['review', 'revisit', 'continue', 'next']);
    expect(r[1]!.reason).toContain('missed 3 questions on aliasing');
    expect(r[1]!.reason).toContain('review 1.01.01 first');
    expect(r[3]!.lessonId).toBe('s1/basics/d');
    for (const x of r) expect(x.reason.length).toBeGreaterThan(10);
  });

  it('skips lessons already practised when choosing the next one', () => {
    const lvl = (id: string) => (id === 's1/basics/d' ? 'proficient' : 'none');
    expect(nextLesson(index.lessons, lvl, index.byId.get('s1/basics/b'))!.id).toBe('s1/basics/c');
    expect(nextLesson(index.lessons, () => 'practiced', index.byId.get('s1/basics/b'))).toBeUndefined();
  });
});

describe('activity summary', () => {
  it('computes a streak ending yesterday when today is empty, and future cells', () => {
    const day = (n: number) => {
      const d = new Date(NOW - n * DAY);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const rows = [1, 2, 3, 5].map((n) => ({ date: day(n), minutes: 30, lessonsOpened: 1, reviews: 0, quizzes: 0, exercises: 0, updatedAt: 0 }));
    const s = activitySummary(rows, NOW, 45, 4);
    expect(s.streak).toBe(3);
    expect(s.weekMinutes).toBe(120);
    expect(s.weeks).toHaveLength(4);
    expect(s.weeks.flat().filter((c) => c.level === null).length).toBe(6 - ((new Date(NOW).getDay() + 6) % 7));
  });
});
