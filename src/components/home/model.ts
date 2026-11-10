/**
 * Dashboard analytics — PURE functions over a learner snapshot and the lesson index
 * (SPEC Part 9.1 dashboard, Part 10.1 mastery-based progress, Part 10.3 adaptive
 * recommendations with reasons). No IndexedDB, no DOM: unit-tested in tests/unit/home/.
 * Owner: home.
 */
import { MASTERY_LABELS, MASTERY_LEVELS, type MasteryLevel } from '../../contracts/lesson';
import type { ActivityRecord, ExerciseAttemptRecord, FlashcardRecord, MilestoneRecord, ProgressRecord, QuizAttemptRecord } from '../../lib/db/schema';
import type { IndexLesson, LessonIndex } from './lesson-index';

export const DAY_MS = 86_400_000;

/** Weight of each level in mastery-weighted progress (0..1). Opening a lesson barely counts. */
export const LEVEL_WEIGHT: Record<MasteryLevel, number> = {
  none: 0,
  introduced: 0.05,
  learning: 0.25,
  practiced: 0.5,
  proficient: 0.8,
  mastered: 1,
};

/** Levels shown in stacked bars, strongest first. */
export const BAR_LEVELS = ['mastered', 'proficient', 'practiced', 'learning', 'introduced'] as const satisfies readonly MasteryLevel[];

export function levelRank(l: MasteryLevel): number {
  return MASTERY_LEVELS.indexOf(l);
}
export function normalizeLevel(l: unknown): MasteryLevel {
  return (MASTERY_LEVELS as readonly string[]).includes(l as string) ? (l as MasteryLevel) : 'introduced';
}
export function levelLabel(l: MasteryLevel): string {
  return MASTERY_LABELS[l];
}

export interface LearnerSnapshot {
  now: number;
  progress: ProgressRecord[];
  quizAttempts: QuizAttemptRecord[];
  exerciseAttempts: ExerciseAttemptRecord[];
  /** Non-deleted cards. */
  flashcards: FlashcardRecord[];
  activity: ActivityRecord[];
  milestones: MilestoneRecord[];
  newCardsPerDay: number;
  goalMinutes: number;
}

export function isNewLearner(s: Pick<LearnerSnapshot, 'progress' | 'activity' | 'flashcards' | 'quizAttempts'>): boolean {
  return s.progress.length === 0 && s.activity.length === 0 && s.quizAttempts.length === 0 && !s.flashcards.some((c) => c.fsrs.reps > 0);
}

export function levelsById(progress: ProgressRecord[]): Map<string, MasteryLevel> {
  return new Map(progress.map((p) => [p.lessonId, normalizeLevel(p.level)]));
}

// ------------------------------------------------------------------ progress

export interface LevelCounts {
  total: number;
  counts: Record<MasteryLevel, number>;
  /** Mastery-weighted progress 0..1. */
  score: number;
}

export function countLevels(lessonIds: string[], levels: Map<string, MasteryLevel>): LevelCounts {
  const counts = Object.fromEntries(MASTERY_LEVELS.map((l) => [l, 0])) as Record<MasteryLevel, number>;
  let weight = 0;
  for (const id of lessonIds) {
    const l = levels.get(id) ?? 'none';
    counts[l]++;
    weight += LEVEL_WEIGHT[l];
  }
  return { total: lessonIds.length, counts, score: lessonIds.length ? weight / lessonIds.length : 0 };
}

export function stageProgress(index: Pick<LessonIndex, 'lessons' | 'stages'>, levels: Map<string, MasteryLevel>): (LevelCounts & { stage: number })[] {
  return index.stages.map((s) => ({ stage: s.n, ...countLevels(index.lessons.filter((l) => l.stage === s.n).map((l) => l.id), levels) }));
}

/** Percent with one decimal below 10 % so early progress is visible ("0.4 %"), integers above. */
export function formatPercent(score: number): string {
  const p = score * 100;
  if (p === 0) return '0%';
  if (p < 10) return `${Math.max(0.1, Math.round(p * 10) / 10)}%`;
  return `${Math.round(p)}%`;
}

// ------------------------------------------------------------------ reviews

export interface DueSummary {
  /** Review / relearning cards due by the end of today. */
  due: number;
  /** New cards available today (capped by the new-cards-per-day setting). */
  fresh: number;
  /** Cards due on each of the next 7 days (index 0 = tomorrow). */
  upcoming: number[];
  lessonsDue: string[];
}

export function endOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function dueSummary(cards: FlashcardRecord[], now: number, newCardsPerDay: number): DueSummary {
  const eod = endOfDay(now);
  const active = cards.filter((c) => !c.suspended && !c.deletedAt);
  const dueCards = active.filter((c) => c.fsrs.state !== 0 && c.due <= eod);
  const newCards = active.filter((c) => c.fsrs.state === 0);
  const upcoming = Array.from({ length: 7 }, () => 0);
  for (const c of active) {
    if (c.fsrs.state === 0 || c.due <= eod) continue;
    const day = Math.floor((c.due - eod - 1) / DAY_MS);
    if (day >= 0 && day < 7) upcoming[day]!++;
  }
  const lessons = new Set<string>();
  for (const c of dueCards) if (c.lessonId) lessons.add(c.lessonId);
  return { due: dueCards.length, fresh: Math.min(newCards.length, Math.max(0, newCardsPerDay)), upcoming, lessonsDue: [...lessons] };
}

// ------------------------------------------------------------------ weak topics

export interface WeakSignal {
  lessonId: string;
  /** Quiz questions missed in the latest attempt, grouped by concept (or "general"). */
  missedByConcept: Record<string, number>;
  missed: number;
  latestQuizScore?: number;
  lapses: number;
  failedExercises: number;
  score: number;
}

/**
 * Weakness per lesson: questions missed in the most recent lesson quiz attempt, flashcard
 * lapses, and exercises whose latest attempt failed. Resolved problems (a later pass) drop out.
 */
export function weakSignals(s: Pick<LearnerSnapshot, 'quizAttempts' | 'exerciseAttempts' | 'flashcards'>): WeakSignal[] {
  const map = new Map<string, WeakSignal>();
  const get = (id: string): WeakSignal => {
    let w = map.get(id);
    if (!w) map.set(id, (w = { lessonId: id, missedByConcept: {}, missed: 0, lapses: 0, failedExercises: 0, score: 0 }));
    return w;
  };
  const latestQuiz = new Map<string, QuizAttemptRecord>();
  for (const a of s.quizAttempts) {
    if (a.source !== 'lesson') continue;
    const prev = latestQuiz.get(a.lessonId);
    if (!prev || a.finishedAt > prev.finishedAt) latestQuiz.set(a.lessonId, a);
  }
  for (const a of latestQuiz.values()) {
    const w = get(a.lessonId);
    w.latestQuizScore = a.score;
    for (const ans of a.answers) {
      if (ans.correct) continue;
      const key = ans.concept || ans.misconception || 'general';
      w.missedByConcept[key] = (w.missedByConcept[key] ?? 0) + 1;
      w.missed++;
    }
  }
  for (const c of s.flashcards) {
    if (!c.lessonId || c.suspended || c.deletedAt || c.fsrs.lapses <= 0) continue;
    get(c.lessonId).lapses += c.fsrs.lapses;
  }
  const latestEx = new Map<string, ExerciseAttemptRecord>();
  for (const e of s.exerciseAttempts) {
    const k = `${e.lessonId}#${e.exerciseId}`;
    const prev = latestEx.get(k);
    if (!prev || e.at > prev.at) latestEx.set(k, e);
  }
  for (const e of latestEx.values()) if (!e.passed) get(e.lessonId).failedExercises++;

  const out: WeakSignal[] = [];
  for (const w of map.values()) {
    const quizPenalty = w.latestQuizScore !== undefined && w.latestQuizScore < 0.6 ? 1 : 0;
    w.score = w.missed + w.lapses * 1.5 + w.failedExercises + quizPenalty;
    if (w.score >= 2) out.push(w);
  }
  return out.sort((a, b) => b.score - a.score || a.lessonId.localeCompare(b.lessonId));
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Human reason for a weak lesson: "missed 3 questions on aliasing · 2 card lapses". */
export function describeWeakness(w: WeakSignal): string {
  const parts: string[] = [];
  const concepts = Object.entries(w.missedByConcept).sort((a, b) => b[1] - a[1]);
  const top = concepts[0];
  if (top && top[0] !== 'general') parts.push(`missed ${plural(top[1], 'question')} on ${top[0].replace(/-/g, ' ')}`);
  else if (w.missed) parts.push(`missed ${plural(w.missed, 'quiz question')}`);
  if (top && top[0] !== 'general' && w.missed > top[1]) parts.push(`${w.missed - top[1]} more missed`);
  if (w.lapses) parts.push(plural(w.lapses, 'card lapse'));
  if (w.failedExercises) parts.push(`${plural(w.failedExercises, 'exercise')} not passing`);
  return parts.join(' · ');
}

/** Turns a weakness description into a sentence opening: "You missed …" / "You have 2 card lapses". */
export function sentence(desc: string): string {
  return desc.startsWith('missed') ? `You ${desc}` : `You have ${desc}`;
}

// ------------------------------------------------------------------ continue + recommendations

export function lastOpened(progress: ProgressRecord[]): ProgressRecord | undefined {
  let best: ProgressRecord | undefined;
  for (const p of progress) if (!best || p.lastOpenedAt > best.lastOpenedAt) best = p;
  return best;
}

/** What the learner should do next on a lesson to reach the next level (SPEC 10.1 table). */
export function nextStepFor(level: MasteryLevel): string {
  switch (level) {
    case 'none':
    case 'introduced':
      return 'Read it through and try the quiz to reach Learning.';
    case 'learning':
      return 'Attempt the exercises and score 60% on the quiz to reach Practiced.';
    case 'practiced':
      return 'Score 80%, pass the coding exercises and tick the mastery checklist to reach Proficient.';
    case 'proficient':
      return 'Keep recalling its cards over at least a week to reach Mastered.';
    case 'mastered':
      return 'Mastered. Its cards keep it fresh.';
  }
}

export type RecommendationKind = 'review' | 'revisit' | 'practice' | 'continue' | 'next' | 'start';

export interface Recommendation {
  kind: RecommendationKind;
  title: string;
  reason: string;
  /** Path below the base ("/review/") — the island adds the base. */
  path: string;
  lessonId?: string;
  code?: string;
}

export interface RecommendInput {
  index: Pick<LessonIndex, 'lessons' | 'byId'>;
  snapshot: Pick<LearnerSnapshot, 'progress' | 'quizAttempts' | 'exerciseAttempts' | 'flashcards' | 'now' | 'newCardsPerDay'>;
  limit?: number;
}

/**
 * Ordered study recommendations, each with its reason (SPEC 10.3):
 *   1. review due cards  2. revisit a weak prerequisite of the current lesson
 *   3. practise the weakest topic  4. continue the current lesson  5. the next lesson.
 * A brand-new learner gets "start" recommendations.
 */
export function recommend({ index, snapshot, limit = 4 }: RecommendInput): Recommendation[] {
  const recs: Recommendation[] = [];
  const used = new Set<string>();
  const levels = levelsById(snapshot.progress);
  const lvl = (id: string) => levels.get(id) ?? 'none';
  const push = (r: Recommendation) => {
    if (r.lessonId && used.has(r.lessonId)) return;
    if (r.lessonId) used.add(r.lessonId);
    recs.push(r);
  };

  const due = dueSummary(snapshot.flashcards, snapshot.now, snapshot.newCardsPerDay);
  if (due.due > 0) {
    const codes = due.lessonsDue.map((id) => index.byId.get(id)?.code).filter(Boolean) as string[];
    const where = codes.length ? ` from ${codes.slice(0, 2).join(', ')}${codes.length > 2 ? ` and ${plural(codes.length - 2, 'other lesson')}` : ''}` : '';
    push({ kind: 'review', title: `Review ${plural(due.due, 'due card')}`, reason: `Recall is strongest when you review on schedule: ${plural(due.due, 'card')}${where} ${due.due === 1 ? 'is' : 'are'} due today.`, path: '/review/' });
  }

  const weak = weakSignals(snapshot);
  const weakById = new Map(weak.map((w) => [w.lessonId, w]));
  const current = lastOpened(snapshot.progress);
  const currentLesson = current ? index.byId.get(current.lessonId) : undefined;

  if (currentLesson) {
    for (const pre of currentLesson.prerequisites) {
      const p = index.byId.get(pre);
      if (!p) continue;
      const w = weakById.get(pre);
      if (w) {
        push({ kind: 'revisit', title: `Revisit ${p.title}`, reason: `${sentence(describeWeakness(w))}; review ${p.code} first. ${currentLesson.code} builds on it.`, path: p.path, lessonId: p.id, code: p.code });
        break;
      }
    }
  }

  const topWeak = weak.find((w) => !used.has(w.lessonId) && index.byId.has(w.lessonId));
  if (topWeak) {
    const l = index.byId.get(topWeak.lessonId)!;
    push({ kind: 'practice', title: `Practise ${l.title}`, reason: `${sentence(describeWeakness(topWeak))}. Redo its quiz and exercises.`, path: l.path, lessonId: l.id, code: l.code });
  }

  if (currentLesson && levelRank(lvl(currentLesson.id)) < levelRank('proficient') && !current?.markedDoneAt) {
    push({ kind: 'continue', title: `Continue ${currentLesson.title}`, reason: `You are at ${levelLabel(lvl(currentLesson.id))}. ${nextStepFor(lvl(currentLesson.id))}`, path: currentLesson.path, lessonId: currentLesson.id, code: currentLesson.code });
  }

  const next = snapshot.progress.length ? nextLesson(index.lessons, lvl, currentLesson) : undefined;
  if (next) {
    const prereqs = next.prerequisites.map((id) => index.byId.get(id)).filter((x): x is IndexLesson => !!x);
    const ready = prereqs.filter((p) => levelRank(lvl(p.id)) >= levelRank('practiced'));
    let reason: string;
    if (prereqs.length && ready.length === prereqs.length) reason = `Its prerequisites (${prereqs.map((p) => p.code).join(', ')}) are at Practiced or better.`;
    else if (currentLesson && next.index === currentLesson.index + 1) reason = `Comes right after ${currentLesson.code} in ${next.moduleTitle}.`;
    else reason = `The next lesson in learning order (${next.moduleTitle}).`;
    if (!next.written) reason += ' Not yet written: it lists the syllabus items it will cover.';
    push({ kind: 'next', title: next.title, reason, path: next.path, lessonId: next.id, code: next.code });
  }

  if (!recs.length || snapshot.progress.length === 0) {
    const first = index.lessons[0];
    if (first) push({ kind: 'start', title: first.title, reason: `Lesson ${first.code} is where the academy begins: the shell, the file system and your tools.`, path: first.path, lessonId: first.id, code: first.code });
    const firstWritten = index.lessons.find((l) => l.written === 2);
    if (firstWritten) push({ kind: 'start', title: firstWritten.title, reason: `A complete lesson (${firstWritten.code}) to see the full format: diagrams, runnable code, quiz, exercises and cards.`, path: firstWritten.path, lessonId: firstWritten.id, code: firstWritten.code });
  }
  return recs.slice(0, limit);
}

/**
 * The next lesson to start: the first lesson after the current one (or after the furthest
 * lesson reached) that the learner has not yet brought to Practiced.
 */
export function nextLesson(lessons: IndexLesson[], lvl: (id: string) => MasteryLevel, current?: IndexLesson): IndexLesson | undefined {
  let from = current ? current.index + 1 : 0;
  if (!current) {
    for (const l of lessons) if (lvl(l.id) !== 'none') from = Math.max(from, l.index + 1);
  }
  for (let i = from; i < lessons.length; i++) {
    const l = lessons[i]!;
    if (levelRank(lvl(l.id)) < levelRank('practiced')) return l;
  }
  return undefined;
}

// ------------------------------------------------------------------ activity (fallback panel)

export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftDay(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const date = new Date(y, m - 1, d, 12);
  date.setDate(date.getDate() + n);
  return dayKey(date.getTime());
}

function active(r?: ActivityRecord): boolean {
  return !!r && (r.minutes > 0 || r.reviews > 0 || r.quizzes > 0 || r.exercises > 0 || r.lessonsOpened > 0);
}

export interface ActivitySummary {
  streak: number;
  weekMinutes: number;
  todayMinutes: number;
  activeDays: number;
  /** Columns of 7 days (Monday first); level 0..4 relative to the daily goal; null = future. */
  weeks: { date: string; minutes: number; level: 0 | 1 | 2 | 3 | 4 | null }[][];
}

export function activitySummary(rows: ActivityRecord[], now: number, goalMinutes: number, weeks = 20): ActivitySummary {
  const byDay = new Map(rows.map((r) => [r.date, r]));
  const today = dayKey(now);
  let cursor = active(byDay.get(today)) ? today : shiftDay(today, -1);
  let streak = 0;
  while (active(byDay.get(cursor))) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  let weekMinutes = 0;
  for (let i = 0; i < 7; i++) weekMinutes += byDay.get(shiftDay(today, -i))?.minutes ?? 0;
  const mondayOffset = (new Date(now).getDay() + 6) % 7;
  const start = shiftDay(today, -mondayOffset - (weeks - 1) * 7);
  const goal = goalMinutes > 0 ? goalMinutes : 45;
  const cols: ActivitySummary['weeks'] = [];
  for (let w = 0; w < weeks; w++) {
    const col: ActivitySummary['weeks'][number] = [];
    for (let i = 0; i < 7; i++) {
      const date = shiftDay(start, w * 7 + i);
      const r = byDay.get(date);
      const minutes = r?.minutes ?? 0;
      let level: 0 | 1 | 2 | 3 | 4 | null = date > today ? null : 0;
      if (level === 0 && active(r)) level = minutes >= goal ? 4 : minutes >= goal / 2 ? 3 : minutes >= goal / 4 ? 2 : 1;
      col.push({ date, minutes, level });
    }
    cols.push(col);
  }
  return { streak, weekMinutes, todayMinutes: byDay.get(today)?.minutes ?? 0, activeDays: rows.filter(active).length, weeks: cols };
}

export function formatMinutes(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}
