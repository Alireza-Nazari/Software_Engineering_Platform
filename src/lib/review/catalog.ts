/**
 * Build-time catalog of review and assessment content: the flashcard deck, topic quizzes,
 * stage exams and the lesson metadata the mastery report needs. BUILD-TIME ONLY (reads
 * content collections and the plan); islands receive the results as props or JSON.
 * OWNER: review.
 */
import { getCollection } from 'astro:content';
import { getAllLessons, getLesson, getStages, lessonHref } from '../curriculum';
import { hasExamFiles } from '../content/exam-files';
import { getWrittenLessons } from '../content/written';
import { renderCards, renderQuestions } from '../content/render-data';
import { renderMarkdown } from '../markdown/render';
import type { RenderedQuestion } from '../../contracts/islands';
import type { QuizQuestion } from '../content/schema';
import type { DeckFile, DeckLesson } from '../srs/types';
import type { ReportLesson } from '../assessment/report';
import { compositeId, seededShuffle } from '../assessment/quiz';
import { href } from '../paths';

/** Written lessons in curriculum order (plan order). */
export async function getWrittenPlanLessons() {
  const written = await getWrittenLessons();
  return getAllLessons().filter((l) => written.has(l.id));
}

let deckCache: Promise<DeckFile> | null = null;

/** Every lesson card (key points + extra cards) with pre-rendered HTML: /review/deck.json. */
export function getDeck(): Promise<DeckFile> {
  deckCache ??= (async () => {
    const [entries, lessons, written] = await Promise.all([getCollection('flashcards'), getCollection('lessons'), getWrittenLessons()]);
    const versions = new Map(lessons.map((l) => [l.id, l.data.version]));
    const out: DeckLesson[] = [];
    for (const plan of getAllLessons()) {
      if (!written.has(plan.id)) continue;
      const entry = entries.find((e) => e.id === plan.id);
      if (!entry) continue;
      const cards = await renderCards(plan.id, entry.data.keyPoints, entry.data.cards);
      if (!cards.length) continue;
      out.push({ lessonId: plan.id, code: plan.code, title: plan.title, stage: plan.stage, href: lessonHref(plan), version: versions.get(plan.id) ?? '0.0.0', cards });
    }
    return { format: 'se-academy-deck', generatedAt: new Date().toISOString(), lessons: out };
  })();
  return deckCache;
}

/** Lesson metadata for the mastery report (written lessons only). */
export async function getReportLessons(): Promise<ReportLesson[]> {
  const [quizzes, exercises] = await Promise.all([getCollection('quizzes'), getCollection('exercises')]);
  const lessons = await getWrittenPlanLessons();
  return lessons.map((l) => {
    const ex = exercises.find((e) => e.id === l.id)?.data.exercises ?? [];
    return {
      id: l.id,
      code: l.code,
      title: l.title,
      href: lessonHref(l),
      stage: l.stage,
      module: l.module,
      prerequisites: l.prerequisites,
      quizCount: quizzes.find((q) => q.id === l.id)?.data.questions.length ?? 0,
      exerciseIds: ex.map((e) => e.id),
      codingExerciseIds: ex.filter((e) => (e.kind === 'coding' || e.kind === 'debugging') && e.tests).map((e) => e.id),
    };
  });
}

/** Ordered lesson refs (all written lessons), for "continue where you left off". */
export async function getWrittenLessonRefs(): Promise<{ id: string; code: string; title: string; href: string }[]> {
  return (await getWrittenPlanLessons()).map((l) => ({ id: l.id, code: l.code, title: l.title, href: lessonHref(l) }));
}

// ------------------------------------------------------------------ topic quizzes

export interface TopicQuizMeta {
  stage: number;
  stageDir: string;
  stageTitle: string;
  module: string;
  moduleTitle: string;
  /** Lessons that contribute questions. */
  lessons: { id: string; code: string; title: string }[];
  questionCount: number;
  href: string;
}

/** Questions per lesson in a topic quiz: enough to cover every lesson, short enough to finish. */
export function questionsPerLesson(lessonCount: number): number {
  return Math.min(5, Math.max(2, Math.ceil(24 / Math.max(1, lessonCount))));
}

async function topicSource(stageNumber: number, moduleSlug: string): Promise<{ lessonId: string; questions: QuizQuestion[] }[]> {
  const quizzes = await getCollection('quizzes');
  const lessons = (await getWrittenPlanLessons()).filter((l) => l.stage === stageNumber && l.module === moduleSlug);
  return lessons
    .map((l) => ({ lessonId: l.id, questions: quizzes.find((q) => q.id === l.id)?.data.questions ?? [] }))
    .filter((x) => x.questions.length > 0);
}

export async function getTopicQuizzes(): Promise<TopicQuizMeta[]> {
  const out: TopicQuizMeta[] = [];
  for (const st of getStages()) {
    for (const m of st.modules) {
      const src = await topicSource(st.number, m.slug);
      if (!src.length) continue;
      const per = questionsPerLesson(src.length);
      out.push({
        stage: st.number,
        stageDir: st.dir,
        stageTitle: st.title,
        module: m.slug,
        moduleTitle: m.title,
        lessons: src.map((s) => {
          const l = getLesson(s.lessonId)!;
          return { id: l.id, code: l.code, title: l.title };
        }),
        questionCount: src.reduce((n, s) => n + Math.min(per, s.questions.length), 0),
        href: href(`/assessments/topic/${st.dir}/${m.slug}/`),
      });
    }
  }
  return out;
}

/** Rendered topic-quiz questions with composite ids ("<lessonId>::<questionId>"). */
export async function getTopicQuestions(stageNumber: number, moduleSlug: string): Promise<RenderedQuestion[]> {
  const src = await topicSource(stageNumber, moduleSlug);
  const per = questionsPerLesson(src.length);
  const out: RenderedQuestion[] = [];
  for (const s of src) {
    const l = getLesson(s.lessonId)!;
    const picked = seededShuffle(s.questions, `topic:${s.lessonId}`).slice(0, per);
    const rendered = await renderQuestions(picked);
    for (const q of rendered) {
      out.push({ ...q, id: compositeId(s.lessonId, q.id), promptHtml: `<p class="quiz-source">${escapeText(`${l.code} · ${l.title}`)}</p>${q.promptHtml}` });
    }
  }
  return out;
}

// ------------------------------------------------------------------ stage exams

export interface ExamMeta {
  id: string;
  stage: number;
  stageDir: string;
  stageTitle: string;
  kind: 'entry' | 'final';
  questionCount: number;
  hasDesign: boolean;
  href: string;
}

/** The exams collection is empty until exam files are written; skip it then so the build stays quiet. */
async function loadExams() {
  return hasExamFiles() ? getCollection('exams') : [];
}

export async function getExams(): Promise<ExamMeta[]> {
  const exams = await loadExams();
  const stages = getStages();
  return exams
    .map((e) => {
      const st = stages.find((s) => s.number === e.data.stage);
      return {
        id: e.id,
        stage: e.data.stage,
        stageDir: st?.dir ?? String(e.data.stage),
        stageTitle: st?.title ?? `Stage ${e.data.stage}`,
        kind: e.data.kind,
        questionCount: e.data.questions.length,
        hasDesign: !!e.data.design,
        href: href(`/assessments/exam/${st?.dir ?? e.data.stage}/${e.data.kind}/`),
      };
    })
    .sort((a, b) => a.stage - b.stage || (a.kind === 'entry' ? -1 : 1));
}

export async function getExam(stageDir: string, kind: 'entry' | 'final') {
  const exams = await loadExams();
  const st = getStages().find((s) => s.dir === stageDir);
  const e = exams.find((x) => x.data.stage === st?.number && x.data.kind === kind);
  if (!e || !st) return null;
  return {
    stage: st,
    kind,
    questions: await renderQuestions(e.data.questions),
    design: e.data.design ? { promptHtml: await renderMarkdown(e.data.design.prompt), rubric: e.data.design.rubric } : null,
  };
}

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
