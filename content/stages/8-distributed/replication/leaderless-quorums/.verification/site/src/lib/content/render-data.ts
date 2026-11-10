/**
 * Converts lesson data (quiz, exercises, cards, mastery) into island props with all Markdown
 * pre-rendered to HTML. BUILD-TIME ONLY. Shared by the MDX wrappers, /design and exam pages.
 * Owner: foundation.
 */
import type { Exercise, KeyPoint, Flashcard, QuizQuestion, LessonFrontmatter } from './schema';
import { MASTERY_DIMENSIONS } from './schema';
import type { MasteryOutcome, RenderedCard, RenderedExercise, RenderedQuestion } from '../../contracts/islands';
import { renderInline, renderMarkdown } from '../markdown/render';

const fence = (code: string, lang = 'text') => `\`\`\`${lang}\n${code.replace(/\n$/, '')}\n\`\`\``;

export async function renderQuestions(qs: QuizQuestion[]): Promise<RenderedQuestion[]> {
  return Promise.all(
    qs.map(async (q) => {
      const base = {
        id: q.id,
        type: q.type,
        promptHtml: await renderMarkdown(q.prompt),
        codeHtml: q.code ? await renderMarkdown(fence(q.code, q.lang ?? 'python')) : undefined,
        concept: q.concept,
        misconception: q.misconception,
        bloom: q.bloom,
      } satisfies Partial<RenderedQuestion>;
      if (q.type === 'true-false') {
        return { ...base, answer: q.answer, explanationTrueHtml: await renderMarkdown(q.explanation.true), explanationFalseHtml: await renderMarkdown(q.explanation.false) };
      }
      return {
        ...base,
        options: await Promise.all(
          q.options.map(async (o, i) => ({ id: o.id ?? String(i), html: await renderInline(o.text), correct: o.correct, explanationHtml: await renderMarkdown(o.explanation) })),
        ),
      };
    }),
  );
}

export async function renderExercises(exs: Exercise[]): Promise<RenderedExercise[]> {
  return Promise.all(
    exs.map(async (e) => ({
      id: e.id,
      title: e.title,
      kind: e.kind,
      bloom: e.bloom,
      difficulty: e.difficulty,
      promptHtml: await renderMarkdown(e.prompt),
      lang: e.lang,
      starter: e.starter,
      starterHtml: e.starter ? await renderMarkdown(fence(e.starter, e.lang === 'ts' ? 'ts' : e.lang)) : undefined,
      solution: e.solution,
      solutionHtml: e.solution ? await renderMarkdown(fence(e.solution, e.lang === 'ts' ? 'ts' : e.lang)) : undefined,
      tests: e.tests,
      hintsHtml: await Promise.all(e.hints.map((h) => renderMarkdown(h))),
      answerHtml: e.answer ? await renderMarkdown(e.answer) : undefined,
      explanationHtml: e.explanation ? await renderMarkdown(e.explanation) : undefined,
      rubric: e.rubric,
    })),
  );
}

export async function renderCards(lessonId: string, keyPoints: KeyPoint[], cards: Flashcard[]): Promise<RenderedCard[]> {
  const all = [
    ...keyPoints.map((k) => ({ cardId: k.id, front: k.card.front, back: k.card.back, fromKeyPoint: true })),
    ...cards.map((c) => ({ cardId: c.id, front: c.front, back: c.back, fromKeyPoint: false })),
  ];
  return Promise.all(all.map(async (c) => ({ ...c, id: `${lessonId}#${c.cardId}`, frontHtml: await renderMarkdown(c.front), backHtml: await renderMarkdown(c.back) })));
}

export async function renderMastery(mastery: LessonFrontmatter['mastery']): Promise<MasteryOutcome[]> {
  const out: MasteryOutcome[] = [];
  for (const d of MASTERY_DIMENSIONS) {
    const list = mastery?.[d] ?? [];
    for (let i = 0; i < list.length; i++) out.push({ key: `${d}:${i}`, dimension: d, html: await renderInline(list[i]) });
  }
  return out;
}
