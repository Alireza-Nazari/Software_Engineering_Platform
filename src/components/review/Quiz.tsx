/**
 * Quiz island (SPEC 4.2 §14): mixed question types, explanation for every option, revealed
 * only after the learner submits. OWNER: review — replace in place; keep QuizIslandProps.
 * Foundation minimal version: whole-quiz submit, score, retry, attempt saved to Dexie.
 */
import { useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { QuizIslandProps, RenderedQuestion } from '../../contracts/islands';

type Answer = string[] | boolean | undefined;

function isCorrect(q: RenderedQuestion, a: Answer): boolean {
  if (q.type === 'true-false') return a === q.answer;
  const chosen = new Set(Array.isArray(a) ? a : []);
  const correct = (q.options ?? []).filter((o) => o.correct).map((o) => o.id);
  return chosen.size === correct.length && correct.every((id) => chosen.has(id));
}

const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export default function Quiz({ lessonId, title = 'Check your understanding', questions, source = 'lesson' }: QuizIslandProps) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [submitted, setSubmitted] = useState(false);
  const [startedAt] = useState(() => Date.now());
  const answered = questions.filter((q) => answers[q.id] !== undefined && (!Array.isArray(answers[q.id]) || (answers[q.id] as string[]).length)).length;
  const score = useMemo(() => questions.filter((q) => isCorrect(q, answers[q.id])).length, [questions, answers]);

  if (!questions.length) {
    return (
      <div className="quiz not-prose quiz-empty">
        <p className="font-medium text-fg">No quiz for this lesson yet.</p>
        <p className="hint">Questions live in quiz.yaml beside the lesson.</p>
      </div>
    );
  }

  function choose(q: RenderedQuestion, value: string | boolean) {
    if (submitted) return;
    setAnswers((prev) => {
      if (q.type === 'multiple') {
        const cur = new Set((prev[q.id] as string[] | undefined) ?? []);
        if (cur.has(value as string)) cur.delete(value as string);
        else cur.add(value as string);
        return { ...prev, [q.id]: [...cur] };
      }
      return { ...prev, [q.id]: q.type === 'true-false' ? (value as boolean) : [value as string] };
    });
  }

  async function submit() {
    setSubmitted(true);
    try {
      const { saveQuizAttempt } = await import('../../lib/db');
      await saveQuizAttempt({
        lessonId,
        source,
        startedAt,
        finishedAt: Date.now(),
        score: score / questions.length,
        answers: questions.map((q) => ({
          questionId: q.id,
          chosen: (answers[q.id] as string[] | boolean | undefined) ?? [],
          correct: isCorrect(q, answers[q.id]),
          concept: q.concept,
          misconception: q.misconception,
        })),
      });
    } catch {
      /* storage unavailable: the quiz still works for this session */
    }
  }

  return (
    <section className="quiz not-prose" aria-label={title}>
      <header className="quiz-head">
        <span className="font-semibold text-fg">{title}</span>
        <span className="code-chip">
          {submitted ? `${score} / ${questions.length} correct` : `${answered} / ${questions.length} answered`}
        </span>
      </header>
      <ol className="quiz-list">
        {questions.map((q, qi) => {
          const a = answers[q.id];
          const ok = submitted && isCorrect(q, a);
          const name = `${lessonId}-${q.id}`;
          const opts =
            q.type === 'true-false'
              ? [
                  { id: 'true', html: 'True', correct: q.answer === true, explanationHtml: q.explanationTrueHtml ?? '' },
                  { id: 'false', html: 'False', correct: q.answer === false, explanationHtml: q.explanationFalseHtml ?? '' },
                ]
              : (q.options ?? []);
          return (
            <li key={q.id} className="quiz-q" data-result={submitted ? (ok ? 'correct' : 'wrong') : undefined}>
              <fieldset>
                <legend className="quiz-prompt">
                  <span className="quiz-num" aria-hidden>
                    {qi + 1}
                  </span>
                  <Html html={q.promptHtml} className="quiz-prompt-text" />
                  {q.type === 'multiple' && <span className="hint">Select all that apply.</span>}
                </legend>
                {q.codeHtml && <Html html={q.codeHtml} className="quiz-code" />}
                <div className="quiz-options">
                  {opts.map((o) => {
                    const checked = q.type === 'true-false' ? a === (o.id === 'true') : Array.isArray(a) && a.includes(o.id);
                    const state = submitted ? (o.correct ? 'correct' : checked ? 'wrong' : 'neutral') : checked ? 'chosen' : 'neutral';
                    return (
                      <label key={o.id} className="quiz-option" data-state={state}>
                        <input
                          type={q.type === 'multiple' ? 'checkbox' : 'radio'}
                          name={name}
                          checked={checked}
                          disabled={submitted}
                          onChange={() => choose(q, q.type === 'true-false' ? o.id === 'true' : o.id)}
                        />
                        <span className="quiz-option-body">
                          <Html html={o.html} className="quiz-option-text" />
                          {submitted && (checked || o.correct) && o.explanationHtml && (
                            <span className="quiz-explanation">
                              <span className="quiz-verdict">
                                {o.correct ? <Check size={13} aria-hidden /> : <X size={13} aria-hidden />}
                                {o.correct ? 'Correct answer' : 'Not quite'}
                              </span>
                              <Html html={o.explanationHtml} />
                            </span>
                          )}
                          {submitted && !checked && !o.correct && o.explanationHtml && (
                            <details className="quiz-why">
                              <summary>Why not this one?</summary>
                              <Html html={o.explanationHtml} />
                            </details>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ol>
      <footer className="quiz-foot">
        {submitted ? (
          <>
            <p className="text-ui text-fg" role="status">
              You answered <strong>{score}</strong> of {questions.length} correctly ({Math.round((score / questions.length) * 100)}%).
              {score < questions.length && ' Read the explanations, then try again.'}
            </p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => (setAnswers({}), setSubmitted(false))}>
              <RotateCcw size={13} aria-hidden /> Try again
            </button>
          </>
        ) : (
          <>
            <p className="hint">Explanations for every option appear after you check your answers.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={submit} disabled={answered === 0}>
              Check answers
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
