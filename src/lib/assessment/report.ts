/**
 * Mastery report and gap analysis (SPEC 9 §9 "mastery reports", 10.3 adaptive learning) —
 * a pure function from learner records + lesson metadata to:
 *   - a per-lesson evidence summary (quiz best/latest, exercises, cards),
 *   - gaps by concept and misconception (questions whose LATEST answer was wrong),
 *   - prioritised recommendations, each with the reason that triggered it.
 * Mastery LEVELS are computed by the data team's engine (src/lib/mastery); this module
 * reports the evidence and the gaps behind them. OWNER: review.
 */
import type { ExerciseAttemptRecord, FlashcardRecord, QuizAttemptRecord } from '../db/schema';
import { PRACTICED_SCORE, PROFICIENT_SCORE, lessonOfQuestion } from './quiz';
import { cardHealthByLesson, type LessonCardHealth } from '../srs/stats';

export interface ReportLesson {
  id: string;
  code: string;
  title: string;
  href: string;
  stage: number;
  module: string;
  prerequisites: string[];
  quizCount: number;
  exerciseIds: string[];
  /** Exercises with automatic tests (coding/debugging). */
  codingExerciseIds: string[];
}

export interface LessonEvidence {
  lessonId: string;
  quizAttempts: number;
  bestQuiz: number | null;
  lastQuiz: number | null;
  lastQuizAt: number | null;
  exercisesAttempted: number;
  exercisesPassed: number;
  exercisesTotal: number;
  /** Coding exercises whose latest attempt failed. */
  failingExercises: string[];
  cards: LessonCardHealth | null;
  /** Questions whose latest answer was wrong. */
  openMisses: number;
}

export interface ConceptGap {
  key: string;
  kind: 'concept' | 'misconception';
  /** Questions currently missed (latest answer wrong). */
  open: number;
  /** All wrong answers ever given on it. */
  total: number;
  lessons: string[];
}

export type RecommendationKind = 'review-cards' | 'revisit-prerequisite' | 'retake-quiz' | 'practice' | 'fix-exercise' | 'leech' | 'continue';

export interface Recommendation {
  kind: RecommendationKind;
  lessonId?: string;
  title: string;
  reason: string;
  href: string;
  /** Higher = more urgent. */
  priority: number;
}

export interface MasteryReport {
  lessons: LessonEvidence[];
  concepts: ConceptGap[];
  misconceptions: ConceptGap[];
  recommendations: Recommendation[];
  totals: { lessonsWithEvidence: number; quizAttempts: number; exerciseAttempts: number; openMisses: number; dueCards: number; proficientQuizzes: number };
}

export interface ReportInput {
  lessons: ReportLesson[];
  quizAttempts: QuizAttemptRecord[];
  exerciseAttempts: ExerciseAttemptRecord[];
  cards: FlashcardRecord[];
  now: number;
  /** Href builder for routes ("/review/"), so the module stays free of base-path logic. */
  href?: (path: string) => string;
  /** The next unstarted lesson in curriculum order, for the "continue" recommendation. */
  nextLesson?: { id: string; code: string; title: string; href: string };
}

interface LatestAnswer {
  correct: boolean;
  at: number;
  concept?: string;
  misconception?: string;
  lessonId: string;
}

export function buildMasteryReport(input: ReportInput): MasteryReport {
  const href = input.href ?? ((p: string) => p);
  const byId = new Map(input.lessons.map((l) => [l.id, l]));
  const cardHealth = cardHealthByLesson(input.cards, input.now);

  // Latest answer per (quiz, question); lesson of each answer from the attempt or the question id.
  const latest = new Map<string, LatestAnswer>();
  const wrongTotals = new Map<string, { kind: ConceptGap['kind']; total: number; lessons: Set<string> }>();
  const lessonQuiz = new Map<string, { attempts: number; best: number; last: number; lastAt: number }>();
  const attempts = [...input.quizAttempts].sort((a, b) => a.finishedAt - b.finishedAt);
  for (const att of attempts) {
    const isLessonQuiz = att.source === 'lesson' && byId.has(att.lessonId);
    if (isLessonQuiz) {
      const q = lessonQuiz.get(att.lessonId) ?? { attempts: 0, best: 0, last: 0, lastAt: 0 };
      q.attempts++;
      q.best = Math.max(q.best, att.score);
      q.last = att.score;
      q.lastAt = att.finishedAt;
      lessonQuiz.set(att.lessonId, q);
    }
    for (const a of att.answers) {
      const lessonId = isLessonQuiz ? att.lessonId : lessonOfQuestion({ id: a.questionId, concept: a.concept });
      if (!lessonId) continue;
      const qid = a.questionId.includes('::') ? a.questionId : `${lessonId}::${a.questionId}`;
      latest.set(qid, { correct: a.correct, at: att.finishedAt, concept: a.concept, misconception: a.misconception, lessonId });
      if (!a.correct) {
        for (const [kind, key] of [['concept', a.concept], ['misconception', a.misconception]] as const) {
          if (!key || /^s\d\//.test(key)) continue;
          const k = `${kind}:${key}`;
          const w = wrongTotals.get(k) ?? { kind, total: 0, lessons: new Set<string>() };
          w.total++;
          w.lessons.add(lessonId);
          wrongTotals.set(k, w);
        }
      }
    }
  }

  // Open (currently missed) questions per concept / misconception / lesson.
  const openBy = new Map<string, number>();
  const openByLesson = new Map<string, number>();
  for (const a of latest.values()) {
    if (a.correct) continue;
    openByLesson.set(a.lessonId, (openByLesson.get(a.lessonId) ?? 0) + 1);
    if (a.concept && !/^s\d\//.test(a.concept)) openBy.set(`concept:${a.concept}`, (openBy.get(`concept:${a.concept}`) ?? 0) + 1);
    if (a.misconception) openBy.set(`misconception:${a.misconception}`, (openBy.get(`misconception:${a.misconception}`) ?? 0) + 1);
  }
  const gaps = [...wrongTotals.entries()].map(([k, w]) => ({ key: k.slice(k.indexOf(':') + 1), kind: w.kind, open: openBy.get(k) ?? 0, total: w.total, lessons: [...w.lessons] }));
  const sortGaps = (a: ConceptGap, b: ConceptGap) => b.open - a.open || b.total - a.total || a.key.localeCompare(b.key);

  // Exercises: latest attempt per exercise decides pass/fail.
  const exLatest = new Map<string, ExerciseAttemptRecord>();
  for (const e of [...input.exerciseAttempts].sort((a, b) => a.at - b.at)) exLatest.set(`${e.lessonId}::${e.exerciseId}`, e);
  const exByLesson = new Map<string, ExerciseAttemptRecord[]>();
  for (const e of exLatest.values()) exByLesson.set(e.lessonId, [...(exByLesson.get(e.lessonId) ?? []), e]);

  const evidenceIds = new Set<string>([...lessonQuiz.keys(), ...exByLesson.keys(), ...cardHealth.keys(), ...openByLesson.keys()]);
  const lessons: LessonEvidence[] = [...evidenceIds]
    .filter((id) => byId.has(id))
    .map((id) => {
      const meta = byId.get(id)!;
      const q = lessonQuiz.get(id);
      const ex = exByLesson.get(id) ?? [];
      const anyPassed = (exId: string) => input.exerciseAttempts.some((e) => e.lessonId === id && e.exerciseId === exId && e.passed);
      return {
        lessonId: id,
        quizAttempts: q?.attempts ?? 0,
        bestQuiz: q ? q.best : null,
        lastQuiz: q ? q.last : null,
        lastQuizAt: q ? q.lastAt : null,
        exercisesAttempted: ex.length,
        exercisesPassed: meta.exerciseIds.filter(anyPassed).length,
        exercisesTotal: meta.exerciseIds.length,
        failingExercises: ex.filter((e) => !e.passed && meta.codingExerciseIds.includes(e.exerciseId) && !anyPassed(e.exerciseId)).map((e) => e.exerciseId),
        cards: cardHealth.get(id) ?? null,
        openMisses: openByLesson.get(id) ?? 0,
      };
    })
    .sort((a, b) => (byId.get(a.lessonId)!.code < byId.get(b.lessonId)!.code ? -1 : 1));

  // ---------------------------------------------------------------- recommendations
  const recs: Recommendation[] = [];
  const label = (id: string) => {
    const l = byId.get(id);
    return l ? `${l.code} ${l.title}` : id;
  };
  const lessonHref = (id: string) => byId.get(id)?.href ?? href('/curriculum/');
  const dueCards = [...cardHealth.values()].reduce((n, h) => n + h.dueNow, 0);
  if (dueCards > 0) {
    recs.push({ kind: 'review-cards', title: `Review ${dueCards} due ${dueCards === 1 ? 'card' : 'cards'}`, reason: 'Cards are most useful on the day they come due; waiting lowers recall.', href: href('/review/'), priority: 90 });
  }

  const weak = new Set<string>();
  for (const l of lessons) {
    const quizWeak = l.bestQuiz !== null && l.bestQuiz < PROFICIENT_SCORE;
    if (quizWeak || l.openMisses > 0 || l.failingExercises.length || (l.cards && l.cards.leeches > 0)) weak.add(l.lessonId);
  }

  for (const l of lessons) {
    const meta = byId.get(l.lessonId)!;
    // Weak prerequisites first: a gap in a prerequisite explains gaps downstream.
    for (const p of meta.prerequisites) {
      if (weak.has(p) && weak.has(l.lessonId)) {
        recs.push({
          kind: 'revisit-prerequisite',
          lessonId: p,
          title: `Revisit ${label(p)}`,
          reason: `You are struggling with ${label(l.lessonId)}, and its prerequisite ${byId.get(p)?.code ?? p} also shows gaps. Fix the foundation first.`,
          href: lessonHref(p),
          priority: 85,
        });
      }
    }
    if (l.openMisses > 0) {
      const topics = gaps.filter((g) => g.open > 0 && g.lessons.includes(l.lessonId) && g.kind === 'concept').map((g) => g.key);
      recs.push({
        kind: 'retake-quiz',
        lessonId: l.lessonId,
        title: `Review ${label(l.lessonId)}, then retake its quiz`,
        reason: `You missed ${l.openMisses} ${l.openMisses === 1 ? 'question' : 'questions'}${topics.length ? ` on ${topics.slice(0, 3).join(', ')}` : ''}; review ${meta.code} first.`,
        href: `${lessonHref(l.lessonId)}#quiz`,
        priority: 70 + Math.min(10, l.openMisses * 2),
      });
    } else if (l.bestQuiz !== null && l.bestQuiz < PROFICIENT_SCORE) {
      recs.push({
        kind: 'retake-quiz',
        lessonId: l.lessonId,
        title: `Retake the quiz for ${label(l.lessonId)}`,
        reason: `Your best score is ${Math.round(l.bestQuiz * 100)}%; Proficient needs ${Math.round(PROFICIENT_SCORE * 100)}%.`,
        href: `${lessonHref(l.lessonId)}#quiz`,
        priority: l.bestQuiz < PRACTICED_SCORE ? 72 : 60,
      });
    }
    if (l.failingExercises.length) {
      recs.push({
        kind: 'fix-exercise',
        lessonId: l.lessonId,
        title: `Finish the failing ${l.failingExercises.length === 1 ? 'exercise' : 'exercises'} in ${meta.code}`,
        reason: `Your latest attempt at ${l.failingExercises.join(', ')} did not pass its tests. Passing coding exercises is required for Proficient.`,
        href: `${lessonHref(l.lessonId)}#exercises`,
        priority: 65,
      });
    } else if (l.exercisesTotal > 0 && l.exercisesAttempted === 0 && l.bestQuiz !== null) {
      recs.push({
        kind: 'practice',
        lessonId: l.lessonId,
        title: `Practise ${label(l.lessonId)}`,
        reason: `You took the quiz but have not attempted any of its ${l.exercisesTotal} exercises yet.`,
        href: `${lessonHref(l.lessonId)}#exercises`,
        priority: 55,
      });
    }
    if (l.cards && l.cards.leeches > 0) {
      recs.push({
        kind: 'leech',
        lessonId: l.lessonId,
        title: `Rework ${l.cards.leeches} hard ${l.cards.leeches === 1 ? 'card' : 'cards'} from ${meta.code}`,
        reason: `They lapsed ${l.cards.lapses} times in total. Re-read the section, then rewrite each card in your own words.`,
        href: href('/review/?filter=leech'),
        priority: 58,
      });
    }
  }
  if (input.nextLesson) {
    recs.push({ kind: 'continue', lessonId: input.nextLesson.id, title: `Continue with ${input.nextLesson.code} ${input.nextLesson.title}`, reason: 'No urgent gaps block it.', href: input.nextLesson.href, priority: recs.length ? 20 : 50 });
  }
  const seen = new Set<string>();
  const recommendations = recs
    .sort((a, b) => b.priority - a.priority)
    .filter((r) => {
      const k = `${r.kind}:${r.lessonId ?? ''}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  return {
    lessons,
    concepts: gaps.filter((g) => g.kind === 'concept').sort(sortGaps),
    misconceptions: gaps.filter((g) => g.kind === 'misconception').sort(sortGaps),
    recommendations,
    totals: {
      lessonsWithEvidence: lessons.length,
      quizAttempts: input.quizAttempts.length,
      exerciseAttempts: input.exerciseAttempts.length,
      openMisses: [...openByLesson.values()].reduce((a, b) => a + b, 0),
      dueCards,
      proficientQuizzes: lessons.filter((l) => (l.bestQuiz ?? 0) >= PROFICIENT_SCORE).length,
    },
  };
}
