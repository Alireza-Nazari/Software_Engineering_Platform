/**
 * Evidence-based mastery engine (SPEC Part 10.1). PURE: no IndexedDB, no DOM, no clock reads
 * except through the `now` argument. Owner: data.
 *
 *   Introduced  opened the lesson
 *   Learning    meaningful time on the lesson, or attempted its quiz
 *   Practiced   attempted the exercises and scored at least 60% on the quiz
 *   Proficient  at least 80% on the quiz, coding exercises passing, self-checklist done
 *   Mastered    Proficient + successful spaced-repetition recall of the lesson's cards across
 *               at least two reviews at least 7 days apart + stage-exam questions on the
 *               topic answered correctly
 *
 * Opening a page never raises a lesson above Introduced, and Introduced contributes nothing
 * to stage or overall progress. Repeated recent card lapses decay the level.
 *
 * The engine returns the level plus human-readable reasons and the concrete steps that would
 * reach the next level, so every badge in the UI can explain itself.
 */
import type { MasteryLevel } from '../../contracts/lesson';

export const LEVEL_ORDER: MasteryLevel[] = ['none', 'introduced', 'learning', 'practiced', 'proficient', 'mastered'];

/** Tunable thresholds. Exported so tests and docs show the exact numbers. */
export const THRESHOLDS = {
  /** Minutes of active time that count as "meaningful" (or this fraction of the estimate). */
  meaningfulMinutes: 5,
  meaningfulFraction: 0.4,
  practicedQuiz: 0.6,
  proficientQuiz: 0.8,
  /** Successful recalls (rating Hard/Good/Easy) needed, spread over at least this many days. */
  masteredRecalls: 2,
  masteredSpanDays: 7,
  /** Share of the latest exam answers on this lesson that must be correct. */
  examPass: 1,
  /** Lapses within the decay window that demote one level (and twice as many: two levels). */
  decayLapses: 3,
  decayWindowDays: 30,
} as const;

const DAY = 86_400_000;

/** Everything the engine needs about one lesson, already gathered from the store. */
export interface MasteryInput {
  /** Lesson has been opened at least once. */
  opened: boolean;
  /** Active minutes on the lesson. */
  minutes: number;
  /** Estimated lesson minutes (plan), used for the "meaningful time" fraction. Optional. */
  estimatedMinutes?: number;
  /** Lesson quiz attempt scores 0..1 in chronological order. */
  quizScores: number[];
  /** Exercise attempts (latest per exercise is what counts for "passing"). */
  exercises: { exerciseId: string; passed: boolean; at: number }[];
  /** Number of exercises / quiz questions the lesson has, when known (0 = it has none). */
  exerciseCount?: number;
  quizCount?: number;
  /** Self-checklist: checked keys and the number of outcomes (when known). */
  checklistChecked: number;
  checklistTotal?: number;
  /** Reviews of the lesson's cards. rating 1 = Again (a lapse when the card was in review). */
  reviews: { at: number; rating: 1 | 2 | 3 | 4; cardId?: string }[];
  /** Explicit lapse evidence (in addition to Again ratings), as timestamps. */
  lapses?: number[];
  /** Stage-exam answers on this lesson: correct or not, by question, chronological. */
  exam: { at: number; correct: boolean; questionId?: string }[];
}

export interface Requirement {
  id: string;
  label: string;
  met: boolean;
  /** Short progress text such as "70% / 80%" or "2 of 3". */
  detail?: string;
}

export interface MasteryResult {
  level: MasteryLevel;
  /** Level before decay (equal to `level` unless lapses demoted it). */
  earned: MasteryLevel;
  decayed: boolean;
  /** Requirements of the next level up from `level` (empty when Mastered). */
  next: Requirement[];
  nextLevel: MasteryLevel | null;
  /** Requirement checklist for every level, for the evidence panel. */
  ladder: { level: MasteryLevel; requirements: Requirement[]; met: boolean }[];
  facts: {
    bestQuiz: number | null;
    latestQuiz: number | null;
    exercisesAttempted: number;
    exercisesPassing: number;
    successfulRecalls: number;
    recallSpanDays: number;
    recentLapses: number;
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function levelIndex(l: MasteryLevel): number {
  return LEVEL_ORDER.indexOf(l);
}

export function maxLevel(a: MasteryLevel, b: MasteryLevel): MasteryLevel {
  return levelIndex(a) >= levelIndex(b) ? a : b;
}

/** Latest attempt per exercise. */
function latestPerExercise(ex: MasteryInput['exercises']): Map<string, boolean> {
  const sorted = [...ex].sort((a, b) => a.at - b.at);
  const m = new Map<string, boolean>();
  // An exercise counts as passing once it has passed; a later failed retry while experimenting
  // does not erase demonstrated ability. "Latest" is kept only for never-passed exercises.
  for (const e of sorted) m.set(e.exerciseId, (m.get(e.exerciseId) ?? false) || e.passed);
  return m;
}

export function computeMastery(input: MasteryInput, now: number = Date.now()): MasteryResult {
  const T = THRESHOLDS;
  const bestQuiz = input.quizScores.length ? Math.max(...input.quizScores) : null;
  const latestQuiz = input.quizScores.length ? input.quizScores[input.quizScores.length - 1] : null;
  const perEx = latestPerExercise(input.exercises);
  const exercisesAttempted = perEx.size;
  const exercisesPassing = [...perEx.values()].filter(Boolean).length;

  const hasQuiz = input.quizCount === undefined ? true : input.quizCount > 0;
  const hasExercises = input.exerciseCount === undefined ? true : input.exerciseCount > 0;

  // ---- Learning
  const meaningful =
    input.minutes >= T.meaningfulMinutes ||
    (!!input.estimatedMinutes && input.estimatedMinutes > 0 && input.minutes >= input.estimatedMinutes * T.meaningfulFraction && input.minutes >= 2);
  const learningReqs: Requirement[] = [
    {
      id: 'time-or-quiz',
      label: 'Spend meaningful time on the lesson or attempt its quiz',
      met: meaningful || input.quizScores.length > 0,
      detail: `${Math.floor(input.minutes)} min active${input.quizScores.length ? `, ${input.quizScores.length} quiz attempt${input.quizScores.length > 1 ? 's' : ''}` : ''}`,
    },
  ];

  // ---- Practiced
  const practicedReqs: Requirement[] = [];
  if (hasExercises)
    practicedReqs.push({
      id: 'exercises-attempted',
      label: 'Attempt the exercises',
      met: exercisesAttempted > 0,
      detail: input.exerciseCount ? `${exercisesAttempted} of ${input.exerciseCount} attempted` : `${exercisesAttempted} attempted`,
    });
  if (hasQuiz)
    practicedReqs.push({
      id: 'quiz-60',
      label: `Score at least ${pct(T.practicedQuiz)} on the quiz`,
      met: bestQuiz !== null && bestQuiz >= T.practicedQuiz,
      detail: bestQuiz === null ? 'not attempted' : `best ${pct(bestQuiz)}`,
    });
  // A lesson with neither a quiz nor exercises cannot be "practiced" by reading alone.
  if (!practicedReqs.length) practicedReqs.push({ id: 'graded-evidence', label: 'Complete graded practice (the lesson has none yet)', met: false });

  // ---- Proficient
  const proficientReqs: Requirement[] = [];
  if (hasQuiz)
    proficientReqs.push({
      id: 'quiz-80',
      label: `Score at least ${pct(T.proficientQuiz)} on the quiz`,
      met: bestQuiz !== null && bestQuiz >= T.proficientQuiz,
      detail: bestQuiz === null ? 'not attempted' : `best ${pct(bestQuiz)}`,
    });
  if (hasExercises) {
    const need = input.exerciseCount ?? exercisesAttempted;
    proficientReqs.push({
      id: 'exercises-passing',
      label: 'All exercises passing',
      met: need > 0 && exercisesPassing >= need,
      detail: `${exercisesPassing} of ${need || '?'} passing`,
    });
  }
  const clTotal = input.checklistTotal;
  proficientReqs.push({
    id: 'checklist',
    label: 'Complete the mastery self-checklist',
    met: clTotal !== undefined ? clTotal === 0 || input.checklistChecked >= clTotal : input.checklistChecked > 0,
    detail: clTotal !== undefined ? `${Math.min(input.checklistChecked, clTotal)} of ${clTotal} checked` : `${input.checklistChecked} checked`,
  });
  if (!hasQuiz && !hasExercises) proficientReqs.push({ id: 'graded-evidence', label: 'Complete graded practice (the lesson has none yet)', met: false });

  // ---- Mastered
  const successes = input.reviews.filter((r) => r.rating >= 2).sort((a, b) => a.at - b.at);
  const recallSpanDays = successes.length >= 2 ? (successes[successes.length - 1].at - successes[0].at) / DAY : 0;
  const recallOk = successes.length >= T.masteredRecalls && recallSpanDays >= T.masteredSpanDays;
  // Latest answer per exam question.
  const examLatest = new Map<string, boolean>();
  input.exam
    .slice()
    .sort((a, b) => a.at - b.at)
    .forEach((e, i) => examLatest.set(e.questionId ?? `#${i}`, e.correct));
  const examAnswers = [...examLatest.values()];
  const examRatio = examAnswers.length ? examAnswers.filter(Boolean).length / examAnswers.length : 0;
  const examOk = examAnswers.length > 0 && examRatio >= T.examPass;
  const masteredReqs: Requirement[] = [
    {
      id: 'recall',
      label: `Recall the lesson's cards in ${T.masteredRecalls}+ reviews at least ${T.masteredSpanDays} days apart`,
      met: recallOk,
      detail: `${successes.length} successful review${successes.length === 1 ? '' : 's'}${successes.length >= 2 ? ` over ${Math.floor(recallSpanDays)} days` : ''}`,
    },
    {
      id: 'exam',
      label: 'Answer the stage-exam questions on this topic correctly',
      met: examOk,
      detail: examAnswers.length ? `${examAnswers.filter(Boolean).length} of ${examAnswers.length} correct` : 'not answered yet',
    },
  ];

  const ladder: MasteryResult['ladder'] = [
    { level: 'introduced', requirements: [{ id: 'opened', label: 'Open the lesson', met: input.opened }], met: input.opened },
    { level: 'learning', requirements: learningReqs, met: learningReqs.every((r) => r.met) },
    { level: 'practiced', requirements: practicedReqs, met: practicedReqs.every((r) => r.met) },
    { level: 'proficient', requirements: proficientReqs, met: proficientReqs.every((r) => r.met) },
    { level: 'mastered', requirements: masteredReqs, met: masteredReqs.every((r) => r.met) },
  ];

  // Levels are cumulative: a level counts only when every level below it is met too.
  // Exception: graded evidence implies the lesson was opened (attempts can come from /review/).
  let earned: MasteryLevel = 'none';
  const anyEvidence = input.opened || input.quizScores.length > 0 || input.exercises.length > 0 || input.reviews.length > 0;
  if (anyEvidence) {
    earned = 'introduced';
    for (const rung of ladder.slice(1)) {
      if (!rung.met) break;
      earned = rung.level;
    }
  }

  // ---- Decay: repeated recent lapses (Again ratings + explicit lapse evidence).
  const since = now - T.decayWindowDays * DAY;
  const lapseTimes = new Set<number>([...input.reviews.filter((r) => r.rating === 1).map((r) => r.at), ...(input.lapses ?? [])]);
  const recentLapses = [...lapseTimes].filter((t) => t >= since && t <= now).length;
  let level = earned;
  let decayed = false;
  if (levelIndex(earned) >= levelIndex('practiced') && recentLapses >= T.decayLapses) {
    const drop = recentLapses >= T.decayLapses * 2 ? 2 : 1;
    const floor = levelIndex('learning');
    level = LEVEL_ORDER[Math.max(floor, levelIndex(earned) - drop)];
    decayed = level !== earned;
  }

  const li = levelIndex(level);
  const nextLevel = li < LEVEL_ORDER.length - 1 ? LEVEL_ORDER[li + 1] : null;
  let next: Requirement[] = nextLevel ? (ladder.find((r) => r.level === nextLevel)?.requirements ?? []) : [];
  if (decayed && nextLevel)
    next = [{ id: 'recover', label: 'Recall the cards you recently forgot (review them successfully)', met: false, detail: `${recentLapses} recent lapses` }, ...next.filter((r) => !r.met)];

  return {
    level,
    earned,
    decayed,
    next,
    nextLevel,
    ladder,
    facts: { bestQuiz, latestQuiz, exercisesAttempted, exercisesPassing, successfulRecalls: successes.length, recallSpanDays, recentLapses },
  };
}

/**
 * Contribution of each level to stage and overall progress. Introduced is 0: opening pages
 * never moves the progress bar (SPEC 10.1).
 */
export const LEVEL_WEIGHT: Record<MasteryLevel, number> = {
  none: 0,
  introduced: 0,
  learning: 0.2,
  practiced: 0.5,
  proficient: 0.8,
  mastered: 1,
};

export interface AggregateProgress {
  /** 0..1 weighted by level. */
  ratio: number;
  total: number;
  counts: Record<MasteryLevel, number>;
  /** Lessons at Proficient or above. */
  solid: number;
}

/**
 * Stage / overall progress from mastery levels. `levels` maps lesson id → level for the lessons
 * the learner touched; `lessonIds` is the full set the aggregate is over (untouched = none).
 */
export function aggregateProgress(lessonIds: string[], levels: Record<string, MasteryLevel | undefined>): AggregateProgress {
  const counts = Object.fromEntries(LEVEL_ORDER.map((l) => [l, 0])) as Record<MasteryLevel, number>;
  let sum = 0;
  for (const id of lessonIds) {
    const l = levels[id] ?? 'none';
    counts[l] += 1;
    sum += LEVEL_WEIGHT[l];
  }
  const total = lessonIds.length;
  return { ratio: total ? sum / total : 0, total, counts, solid: counts.proficient + counts.mastered };
}
