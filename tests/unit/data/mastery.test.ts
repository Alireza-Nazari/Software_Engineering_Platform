import { describe, expect, it } from 'vitest';
import { aggregateProgress, computeMastery, LEVEL_WEIGHT, type MasteryInput } from '../../../src/lib/mastery';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 10, 12);

function input(p: Partial<MasteryInput> = {}): MasteryInput {
  return {
    opened: true,
    minutes: 0,
    quizScores: [],
    exercises: [],
    exerciseCount: 3,
    quizCount: 5,
    checklistChecked: 0,
    checklistTotal: 4,
    reviews: [],
    exam: [],
    ...p,
  };
}

const passAll = [
  { exerciseId: 'a', passed: true, at: 1 },
  { exerciseId: 'b', passed: true, at: 2 },
  { exerciseId: 'c', passed: true, at: 3 },
];
const proficient = (p: Partial<MasteryInput> = {}) => input({ minutes: 30, quizScores: [0.9], exercises: passAll, checklistChecked: 4, ...p });

describe('mastery levels (SPEC 10.1)', () => {
  it('is none without any evidence', () => {
    expect(computeMastery(input({ opened: false }), NOW).level).toBe('none');
  });

  it('opening a page never goes beyond Introduced, however often or long-ago', () => {
    const r = computeMastery(input({ minutes: 1 }), NOW);
    expect(r.level).toBe('introduced');
    expect(r.nextLevel).toBe('learning');
  });

  it('Learning: meaningful time or a quiz attempt', () => {
    expect(computeMastery(input({ minutes: 5 }), NOW).level).toBe('learning');
    expect(computeMastery(input({ quizScores: [0.2] }), NOW).level).toBe('learning');
    // 40% of a short lesson's estimate also counts (at least 2 minutes)
    expect(computeMastery(input({ minutes: 4, estimatedMinutes: 10 }), NOW).level).toBe('learning');
  });

  it('Practiced: exercises attempted AND quiz >= 60%', () => {
    expect(computeMastery(input({ quizScores: [0.6] }), NOW).level).toBe('learning');
    expect(computeMastery(input({ quizScores: [0.6], exercises: [{ exerciseId: 'a', passed: false, at: 1 }] }), NOW).level).toBe('practiced');
    expect(computeMastery(input({ quizScores: [0.5], exercises: [{ exerciseId: 'a', passed: true, at: 1 }] }), NOW).level).toBe('learning');
  });

  it('Proficient: quiz >= 80%, all exercises passing, checklist done', () => {
    expect(computeMastery(proficient(), NOW).level).toBe('proficient');
    expect(computeMastery(proficient({ checklistChecked: 3 }), NOW).level).toBe('practiced');
    expect(computeMastery(proficient({ quizScores: [0.7] }), NOW).level).toBe('practiced');
    expect(computeMastery(proficient({ exercises: passAll.slice(0, 2) }), NOW).level).toBe('practiced');
  });

  it('a later failed retry does not erase a passed exercise', () => {
    const ex = [...passAll, { exerciseId: 'a', passed: false, at: 9 }];
    expect(computeMastery(proficient({ exercises: ex }), NOW).level).toBe('proficient');
  });

  it('Mastered needs two successful recalls >= 7 days apart and correct exam answers', () => {
    const reviews = [
      { at: NOW - 10 * DAY, rating: 3 as const },
      { at: NOW - 2 * DAY, rating: 3 as const },
    ];
    expect(computeMastery(proficient({ reviews }), NOW).level).toBe('proficient');
    const exam = [{ at: NOW - DAY, correct: true, questionId: 'q1' }];
    expect(computeMastery(proficient({ reviews, exam }), NOW).level).toBe('mastered');
    const close = [
      { at: NOW - 3 * DAY, rating: 3 as const },
      { at: NOW - 2 * DAY, rating: 4 as const },
    ];
    expect(computeMastery(proficient({ reviews: close, exam }), NOW).level).toBe('proficient');
    // the latest answer to a question counts
    const examRetry = [
      { at: NOW - 3 * DAY, correct: true, questionId: 'q1' },
      { at: NOW - DAY, correct: false, questionId: 'q1' },
    ];
    expect(computeMastery(proficient({ reviews, exam: examRetry }), NOW).level).toBe('proficient');
  });

  it('levels are cumulative: exam and recall alone do not skip lower levels', () => {
    const r = computeMastery(
      input({ reviews: [{ at: NOW - 20 * DAY, rating: 4 }, { at: NOW, rating: 4 }], exam: [{ at: NOW, correct: true }] }),
      NOW,
    );
    expect(r.level).toBe('introduced');
  });

  it('decays when cards lapse repeatedly', () => {
    const lapses = [NOW - 5 * DAY, NOW - 3 * DAY, NOW - DAY];
    const r = computeMastery(proficient({ lapses }), NOW);
    expect(r.earned).toBe('proficient');
    expect(r.level).toBe('practiced');
    expect(r.decayed).toBe(true);
    expect(r.next[0].id).toBe('recover');
    // old lapses outside the window do not count
    const old = computeMastery(proficient({ lapses: lapses.map((t) => t - 60 * DAY) }), NOW);
    expect(old.level).toBe('proficient');
    // six lapses drop two levels, never below learning
    const many = computeMastery(proficient({ reviews: Array.from({ length: 6 }, (_, i) => ({ at: NOW - i * DAY, rating: 1 as const })) }), NOW);
    expect(many.level).toBe('learning');
  });

  it('lessons without quiz and exercises cannot be practiced by reading', () => {
    const r = computeMastery(input({ minutes: 60, quizCount: 0, exerciseCount: 0 }), NOW);
    expect(r.level).toBe('learning');
    expect(r.next.some((x) => x.id === 'graded-evidence')).toBe(true);
  });

  it('explains the next level', () => {
    const r = computeMastery(input({ minutes: 10, quizScores: [0.4] }), NOW);
    expect(r.level).toBe('learning');
    expect(r.next.map((x) => [x.id, x.met])).toEqual([
      ['exercises-attempted', false],
      ['quiz-60', false],
    ]);
    expect(r.next[1].detail).toBe('best 40%');
  });
});

describe('aggregate progress', () => {
  it('weights by level; introduced contributes nothing', () => {
    expect(LEVEL_WEIGHT.introduced).toBe(0);
    const agg = aggregateProgress(['a', 'b', 'c', 'd'], { a: 'mastered', b: 'introduced', c: 'proficient' });
    expect(agg.total).toBe(4);
    expect(agg.counts.none).toBe(1);
    expect(agg.solid).toBe(2);
    expect(agg.ratio).toBeCloseTo((1 + 0 + 0.8 + 0) / 4);
    expect(aggregateProgress([], {}).ratio).toBe(0);
  });
});
