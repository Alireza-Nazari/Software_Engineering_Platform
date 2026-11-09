import { describe, expect, it } from 'vitest';
import {
  breakdownByLesson,
  compositeId,
  isAnswered,
  isCorrect,
  lessonOfQuestion,
  optionOrder,
  scoreBand,
  scoreQuiz,
  seededShuffle,
  toQuizAnswers,
  type GradableQuestion,
} from '../../../src/lib/assessment/quiz';
import { buildMasteryReport, type ReportLesson } from '../../../src/lib/assessment/report';
import { canReveal, exerciseStatus, isAutoGraded, selfGradePassed } from '../../../src/lib/assessment/exercise';
import { newLessonCard } from '../../../src/lib/srs/cards';
import type { QuizAttemptRecord } from '../../../src/lib/db/schema';

const single: GradableQuestion = { id: 'q1', type: 'single', concept: 'aliasing', misconception: 'Assignment copies', options: [{ id: 'a', correct: false }, { id: 'b', correct: true }] };
const multi: GradableQuestion = { id: 'q2', type: 'multiple', options: [{ id: 'a', correct: true }, { id: 'b', correct: true }, { id: 'c', correct: false }] };
const tf: GradableQuestion = { id: 'q3', type: 'true-false', answer: false };

describe('quiz grading', () => {
  it('grades each question type', () => {
    expect(isCorrect(single, ['b'])).toBe(true);
    expect(isCorrect(single, ['a'])).toBe(false);
    expect(isCorrect(multi, ['b', 'a'])).toBe(true);
    expect(isCorrect(multi, ['a'])).toBe(false);
    expect(isCorrect(multi, ['a', 'b', 'c'])).toBe(false);
    expect(isCorrect(tf, false)).toBe(true);
    expect(isCorrect(tf, undefined)).toBe(false);
    expect(isAnswered(tf, false)).toBe(true);
    expect(isAnswered(single, [])).toBe(false);
  });

  it('scores and serialises answers with concept tags', () => {
    const answers = { q1: ['b'], q2: ['a'], q3: false };
    expect(scoreQuiz([single, multi, tf], answers)).toEqual({ correct: 2, total: 3, ratio: 2 / 3 });
    const rows = toQuizAnswers([single, multi], answers);
    expect(rows[0]).toEqual({ questionId: 'q1', chosen: ['b'], correct: true, concept: 'aliasing', misconception: 'Assignment copies' });
    expect(rows[1]!.correct).toBe(false);
    expect(scoreBand(0.85)).toBe('proficient');
    expect(scoreBand(0.6)).toBe('practiced');
    expect(scoreBand(0.2)).toBe('learning');
  });

  it('attributes composite-quiz questions to lessons', () => {
    expect(lessonOfQuestion({ id: compositeId('s1/basics/x', 'q1') })).toBe('s1/basics/x');
    expect(lessonOfQuestion({ id: 'q1', concept: 's1/basics/y' })).toBe('s1/basics/y');
    expect(lessonOfQuestion({ id: 'q1', concept: 'aliasing' })).toBeUndefined();
    const qs = [
      { ...single, id: 's1/a/b::q1' },
      { ...tf, id: 's1/a/b::q3' },
      { ...tf, id: 's1/a/c::q3' },
    ];
    const by = breakdownByLesson(qs, { 's1/a/b::q1': ['b'], 's1/a/b::q3': true, 's1/a/c::q3': false });
    expect(by.get('s1/a/b')).toEqual({ correct: 1, total: 2, ratio: 0.5 });
    expect(by.get('s1/a/c')).toEqual({ correct: 1, total: 1, ratio: 1 });
  });

  it('keeps authored order first, then shuffles deterministically per attempt', () => {
    const opts = [{ id: 'a', text: 'x' }, { id: 'b', text: 'y' }, { id: 'c', text: 'z' }, { id: 'd', text: 'All of the above' }];
    expect(optionOrder(opts, 'q', 0).map((o) => o.id)).toEqual(['a', 'b', 'c', 'd']);
    const one = optionOrder(opts, 'q', 1).map((o) => o.id);
    expect(optionOrder(opts, 'q', 1).map((o) => o.id)).toEqual(one);
    expect(one.at(-1)).toBe('d');
    expect([...one].sort()).toEqual(['a', 'b', 'c', 'd']);
    const many = new Set(Array.from({ length: 12 }, (_, i) => seededShuffle([1, 2, 3, 4, 5], `s${i}`).join('')));
    expect(many.size).toBeGreaterThan(3);
  });
});

describe('exercise rules', () => {
  it('auto-grades only Python coding/debugging exercises with tests', () => {
    expect(isAutoGraded({ kind: 'coding', tests: 'def test_x(): pass', lang: 'python' })).toBe(true);
    expect(isAutoGraded({ kind: 'coding', tests: 'x', lang: 'sql' })).toBe(false);
    expect(isAutoGraded({ kind: 'design' })).toBe(false);
  });
  it('reveals only after an attempt and summarises attempts', () => {
    expect(canReveal({ attemptedNow: false, storedAttempts: 0 })).toBe(false);
    expect(canReveal({ attemptedNow: false, storedAttempts: 1 })).toBe(true);
    expect(selfGradePassed('partly')).toBe(false);
    const s = exerciseStatus([
      { passed: false, at: 1, hintsUsed: 0, revealedSolution: false },
      { passed: true, at: 5, hintsUsed: 2, revealedSolution: false },
    ]);
    expect(s).toEqual({ attempted: true, passed: true, attempts: 2, lastAt: 5, bestHintsUsed: 2, revealedSolution: false });
  });
});

describe('mastery report', () => {
  const lessons: ReportLesson[] = [
    { id: 's1/basics/a', code: '1.01.01', title: 'Names', href: '/learn/a/', stage: 1, module: 'basics', prerequisites: [], quizCount: 3, exerciseIds: ['e1', 'e2'], codingExerciseIds: ['e2'] },
    { id: 's1/basics/b', code: '1.01.02', title: 'Aliasing', href: '/learn/b/', stage: 1, module: 'basics', prerequisites: ['s1/basics/a'], quizCount: 3, exerciseIds: ['e1'], codingExerciseIds: [] },
  ];
  const attempt = (lessonId: string, score: number, at: number, answers: QuizAttemptRecord['answers']): QuizAttemptRecord => ({ lessonId, source: 'lesson', score, startedAt: at - 10, finishedAt: at, answers });
  const NOW = 1_000_000_000_000;

  it('finds open misses per concept and recommends with reasons, prerequisites first', () => {
    const report = buildMasteryReport({
      lessons,
      now: NOW,
      quizAttempts: [
        attempt('s1/basics/a', 1 / 3, 1, [
          { questionId: 'q1', chosen: ['a'], correct: false, concept: 'names' },
          { questionId: 'q2', chosen: ['a'], correct: false, concept: 'names' },
          { questionId: 'q3', chosen: ['a'], correct: true },
        ]),
        attempt('s1/basics/b', 1 / 3, 2, [
          { questionId: 'q1', chosen: ['a'], correct: false, concept: 'aliasing', misconception: 'Assignment copies' },
          { questionId: 'q2', chosen: ['a'], correct: false, concept: 'aliasing' },
          { questionId: 'q3', chosen: ['a'], correct: false, concept: 'aliasing' },
        ]),
        // Later retake of lesson b fixes q1.
        attempt('s1/basics/b', 2 / 3, 3, [
          { questionId: 'q1', chosen: ['b'], correct: true, concept: 'aliasing', misconception: 'Assignment copies' },
          { questionId: 'q2', chosen: ['a'], correct: false, concept: 'aliasing' },
          { questionId: 'q3', chosen: ['b'], correct: true, concept: 'aliasing' },
        ]),
      ],
      exerciseAttempts: [{ lessonId: 's1/basics/a', exerciseId: 'e2', passed: false, hintsUsed: 1, revealedSolution: false, at: 5 }],
      cards: [],
    });
    const b = report.lessons.find((l) => l.lessonId === 's1/basics/b')!;
    expect(b).toMatchObject({ quizAttempts: 2, bestQuiz: 2 / 3, lastQuiz: 2 / 3, openMisses: 1 });
    const aliasing = report.concepts.find((c) => c.key === 'aliasing')!;
    expect(aliasing).toMatchObject({ open: 1, total: 4 });
    expect(report.misconceptions[0]).toMatchObject({ key: 'Assignment copies', open: 0, total: 1 });
    const a = report.lessons.find((l) => l.lessonId === 's1/basics/a')!;
    expect(a.failingExercises).toEqual(['e2']);
    const top = report.recommendations[0]!;
    expect(top.kind).toBe('revisit-prerequisite');
    expect(top.lessonId).toBe('s1/basics/a');
    const retake = report.recommendations.find((r) => r.kind === 'retake-quiz' && r.lessonId === 's1/basics/a')!;
    expect(retake.reason).toBe('You missed 2 questions on names; review 1.01.01 first.');
    expect(report.recommendations.some((r) => r.kind === 'fix-exercise')).toBe(true);
  });

  it('counts due cards, leeches and composite-quiz evidence', () => {
    const base = newLessonCard({ id: 's1/basics/b#k', lessonId: 's1/basics/b', front: 'f', back: 'b', tags: [] }, NOW - 1e9);
    const due = { ...base, fsrs: { ...base.fsrs, state: 2 as const, due: NOW - 1, lapses: 5 } };
    const report = buildMasteryReport({
      lessons,
      now: NOW,
      cards: [due],
      exerciseAttempts: [],
      quizAttempts: [{ lessonId: 'exam:1:final', source: 'exam', score: 0, startedAt: 0, finishedAt: 1, answers: [{ questionId: 'x', chosen: [], correct: false, concept: 's1/basics/a' }] }],
      nextLesson: { id: 's1/basics/c', code: '1.01.03', title: 'Next', href: '/c/' },
    });
    expect(report.totals.dueCards).toBe(1);
    expect(report.recommendations[0]!.kind).toBe('review-cards');
    expect(report.recommendations.some((r) => r.kind === 'leech')).toBe(true);
    expect(report.lessons.find((l) => l.lessonId === 's1/basics/a')!.openMisses).toBe(1);
    expect(report.recommendations.at(-1)!.kind).toBe('continue');
  });

  it('is empty without evidence but still suggests continuing', () => {
    const r = buildMasteryReport({ lessons, now: NOW, cards: [], exerciseAttempts: [], quizAttempts: [], nextLesson: { id: 'x', code: '1', title: 'T', href: '/' } });
    expect(r.lessons).toEqual([]);
    expect(r.recommendations.map((x) => x.kind)).toEqual(['continue']);
  });
});
