/**
 * Pure activity statistics: streaks, weekly minutes and a calendar heatmap model, computed
 * from daily ActivityRecord rollups. No IndexedDB here. Owner: data.
 */
import type { ActivityRecord } from '../db/schema';

const DAY = 86_400_000;

/** Local "YYYY-MM-DD" for a timestamp (duplicated from db to keep this module pure). */
export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Shift a local day key by n days (DST-safe: uses noon). */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  date.setDate(date.getDate() + n);
  return dayKey(date.getTime());
}

/** A day counts as active when the learner did anything measurable. */
export function isActive(r: Pick<ActivityRecord, 'minutes' | 'reviews' | 'quizzes' | 'exercises' | 'lessonsOpened'> | undefined): boolean {
  if (!r) return false;
  return r.minutes > 0 || r.reviews > 0 || r.quizzes > 0 || r.exercises > 0;
}

export interface ActivityStats {
  /** Consecutive active days ending today (or yesterday, if today has no activity yet). */
  currentStreak: number;
  longestStreak: number;
  todayMinutes: number;
  /** Minutes in the last 7 days including today. */
  weekMinutes: number;
  /** Days in the last 7 on which the daily goal was met. */
  weekGoalDays: number;
  activeDays: number;
  totalMinutes: number;
}

export function activityStats(rows: ActivityRecord[], now: number, goalMinutes: number): ActivityStats {
  const byDay = new Map(rows.map((r) => [r.date, r]));
  const today = dayKey(now);
  let cursor = isActive(byDay.get(today)) ? today : addDays(today, -1);
  let currentStreak = 0;
  while (isActive(byDay.get(cursor))) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }
  const activeKeys = rows.filter(isActive).map((r) => r.date).sort();
  let longestStreak = 0;
  let run = 0;
  let prev = '';
  for (const k of activeKeys) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    prev = k;
  }
  let weekMinutes = 0;
  let weekGoalDays = 0;
  for (let i = 0; i < 7; i++) {
    const r = byDay.get(addDays(today, -i));
    weekMinutes += r?.minutes ?? 0;
    if (r && goalMinutes > 0 && r.minutes >= goalMinutes) weekGoalDays++;
  }
  return {
    currentStreak,
    longestStreak,
    todayMinutes: byDay.get(today)?.minutes ?? 0,
    weekMinutes,
    weekGoalDays,
    activeDays: activeKeys.length,
    totalMinutes: rows.reduce((s, r) => s + r.minutes, 0),
  };
}

export interface HeatCell {
  date: string;
  minutes: number;
  /** 0 (none) … 4 (goal met or more). */
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

/**
 * Calendar heatmap: `weeks` columns of 7 days (Monday first), ending with the current week.
 * Levels are relative to the daily goal so the colors mean something.
 */
export function heatmap(rows: ActivityRecord[], now: number, goalMinutes: number, weeks = 26): HeatCell[][] {
  const byDay = new Map(rows.map((r) => [r.date, r]));
  const today = dayKey(now);
  const d = new Date(now);
  const mondayOffset = (d.getDay() + 6) % 7; // 0 = Monday
  const start = addDays(today, -mondayOffset - (weeks - 1) * 7);
  const goal = goalMinutes > 0 ? goalMinutes : 45;
  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, w * 7 + i);
      const r = byDay.get(date);
      const minutes = r?.minutes ?? 0;
      const active = isActive(r);
      let level: HeatCell['level'] = 0;
      if (active) level = minutes >= goal ? 4 : minutes >= goal / 2 ? 3 : minutes >= goal / 4 ? 2 : 1;
      col.push({ date, minutes, level, future: date > today });
    }
    cols.push(col);
  }
  return cols;
}

export { DAY };
