/**
 * Curriculum access over coverage/plan.json. SERVER/BUILD-TIME ONLY: importing this from a
 * React island would ship the 600 KB plan to the browser. Pass the data you need as props.
 * Owner: foundation. Contract: docs/CONTRACTS.md §Curriculum API.
 */
import planJson from '../../../coverage/plan.json';
import type { Plan, PlanLesson, PlanModule, PlanStage } from './types';
import { href } from '../paths';

export type { Plan, PlanLesson, PlanModule, PlanStage } from './types';

const plan = planJson as unknown as Plan;
const lessonById = new Map(plan.lessons.map((l) => [l.id, l]));
const lessonIndex = new Map(plan.lessons.map((l, i) => [l.id, i]));

export const STAGE_SHORT_TITLES: Record<number, string> = {
  0: 'Environment',
  1: 'Python',
  2: 'Data Structures & Algorithms',
  3: 'Systems & Networking',
  4: 'Databases',
  5: 'Backend & Web',
  6: 'Design & Architecture',
  7: 'Infrastructure & DevOps',
  8: 'Distributed Systems',
  9: 'Professional Practice',
};

export function getPlan(): Plan {
  return plan;
}
export function getStages(): PlanStage[] {
  return plan.stages;
}
export function getStage(key: number | string): PlanStage | undefined {
  return plan.stages.find((s) => s.number === key || s.dir === key || String(s.number) === key);
}
export function getModule(stageKey: number | string, moduleSlug: string): PlanModule | undefined {
  return getStage(stageKey)?.modules.find((m) => m.slug === moduleSlug);
}
export function getLesson(id: string): PlanLesson | undefined {
  return lessonById.get(id);
}
export function getAllLessons(): PlanLesson[] {
  return plan.lessons;
}
export function getLessonsOfModule(stageKey: number | string, moduleSlug: string): PlanLesson[] {
  const mod = getModule(stageKey, moduleSlug);
  return mod ? mod.lessons.map((id) => lessonById.get(id)).filter((l): l is PlanLesson => !!l) : [];
}
export function getLessonsOfStage(stageKey: number | string): PlanLesson[] {
  const st = getStage(stageKey);
  return st ? plan.lessons.filter((l) => l.stage === st.number) : [];
}

/** Previous/next lesson in global curriculum order (crosses module and stage boundaries). */
export function getPrevNext(id: string): { prev?: PlanLesson; next?: PlanLesson } {
  const i = lessonIndex.get(id);
  if (i === undefined) return {};
  return { prev: plan.lessons[i - 1], next: plan.lessons[i + 1] };
}

/** Sum of estimated minutes across lessons. */
export function totalMinutes(lessons: PlanLesson[]): number {
  return lessons.reduce((s, l) => s + (l.minutes || 0), 0);
}

export function formatHours(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  return `${h >= 10 ? Math.round(h) : Math.round(h * 10) / 10} h`;
}

// ---------- URLs ----------
export function stageHref(stage: PlanStage | number): string {
  const st = typeof stage === 'number' ? getStage(stage) : stage;
  return href(`/learn/${st?.dir ?? stage}/`);
}
export function moduleHref(stage: PlanStage | number, moduleSlug: string): string {
  const st = typeof stage === 'number' ? getStage(stage) : stage;
  return href(`/learn/${st?.dir ?? stage}/${moduleSlug}/`);
}
export function lessonHref(lesson: PlanLesson | string): string {
  const l = typeof lesson === 'string' ? lessonById.get(lesson) : lesson;
  if (!l) return href('/curriculum/');
  return href(`/learn/${l.stageDir}/${l.module}/${l.slug}/`);
}
