/**
 * Quiz island (SPEC 4.2 §14, 10.1, 10.3). OWNER: review — keeps QuizIslandProps.
 *
 *  - Mixed types: single, multiple ("select all"), code output, true/false.
 *  - Explanations for EVERY option after checking: the chosen and the correct option open,
 *    the others behind "Why not this one?".
 *  - Retries: "Retry missed" re-asks only the wrong questions (practice, recorded as gap
 *    evidence but never as a quiz score); "Retake quiz" starts a full new attempt with options
 *    reshuffled (seeded per attempt), recorded as a scored attempt.
 *  - Evidence: QuizAttemptRecord + `quiz` evidence (lesson) or `exam` evidence (exams). For
 *    composite quizzes (topic quizzes and exams, question ids "<lessonId>::<id>") each lesson
 *    also gets its own `quiz`/`exam` evidence with its sub-score.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleAlert, History, RotateCcw, Shuffle, X } from 'lucide-react';
import type { QuizIslandProps, RenderedOption, RenderedQuestion } from '../../contracts/islands';
import { breakdownByLesson, compositeId, isAnswered, isCorrect, optionOrder, scoreBand, scoreQuiz, toQuizAnswers, type Answer } from '../../lib/assessment/quiz';
import { Html, loadDb } from './shared';

type Mode = 'answering' | 'checked';

const BAND_LABEL = { proficient: 'Proficient range', practiced: 'Practiced range', learning: 'Keep practising' } as const;
const BAND_BADGE = { proficient: 'badge-success', practiced: 'badge-warning', learning: 'badge-danger' } as const;
const LETTERS = 'ABCDEFGH';

function optionsOf(q: RenderedQuestion): RenderedOption[] {
  if (q.type === 'true-false') {
    return [
      { id: 'true', html: 'True', correct: q.answer === true, explanationHtml: q.explanationTrueHtml ?? '' },
      { id: 'false', html: 'False', correct: q.answer === false, explanationHtml: q.explanationFalseHtml ?? '' },
    ];
  }
  return q.options ?? [];
}

function chosenIds(q: RenderedQuestion, a: Answer): string[] {
  if (q.type === 'true-false') return typeof a === 'boolean' ? [String(a)] : [];
  return Array.isArray(a) ? a : [];
}

interface PastSummary {
  attempts: number;
  best: number;
  last: number;
}

export default function Quiz({ lessonId, title = 'Check your understanding', questions, source = 'lesson' }: QuizIslandProps) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [mode, setMode] = useState<Mode>('answering');
  /** Questions asked in the current round (all, or only the missed ones). */
  const [round, setRound] = useState<string[]>(() => questions.map((q) => q.id));
  const [practice, setPractice] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [past, setPast] = useState<PastSummary | null>(null);
  const [saveError, setSaveError] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const firstQuestionRef = useRef<HTMLLIElement>(null);
  const isExam = source === 'exam' || source === 'entry';

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const asked = useMemo(() => round.map((id) => byId.get(id)).filter((q): q is RenderedQuestion => !!q), [round, byId]);
  const answeredCount = asked.filter((q) => isAnswered(q, answers[q.id])).length;
  const score = useMemo(() => scoreQuiz(asked, answers), [asked, answers]);
  const fullScore = useMemo(() => scoreQuiz(questions, answers), [questions, answers]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { getDB } = await loadDb();
        const rows = await getDB().quizAttempts.where('lessonId').equals(lessonId).toArray();
        if (!alive || !rows.length) return;
        rows.sort((a, b) => a.finishedAt - b.finishedAt);
        setPast({ attempts: rows.length, best: Math.max(...rows.map((r) => r.score)), last: rows.at(-1)!.score });
      } catch {
        /* storage unavailable: the quiz still works */
      }
    })();
    return () => {
      alive = false;
    };
  }, [lessonId]);

  if (!questions.length) {
    return (
      <div className="quiz not-prose quiz-empty">
        <p className="font-medium text-fg">No quiz for this {source === 'lesson' ? 'lesson' : 'assessment'} yet.</p>
        <p className="hint">{source === 'lesson' ? 'Questions live in quiz.yaml beside the lesson.' : 'Questions are added when the stage content is written.'}</p>
      </div>
    );
  }

  function choose(q: RenderedQuestion, value: string) {
    if (mode !== 'answering') return;
    setAnswers((prev) => {
      if (q.type === 'multiple') {
        const cur = new Set((prev[q.id] as string[] | undefined) ?? []);
        if (cur.has(value)) cur.delete(value);
        else cur.add(value);
        return { ...prev, [q.id]: [...cur] };
      }
      return { ...prev, [q.id]: q.type === 'true-false' ? value === 'true' : [value] };
    });
  }

  async function record() {
    const finishedAt = Date.now();
    try {
      const db = await loadDb();
      if (practice) {
        // Practice round: gap evidence only (latest answer per question), never a scored attempt.
        const lessonOf = (id: string) => (id.includes('::') ? id : compositeId(lessonId, id));
        await db.getDB().quizAttempts.add({
          lessonId: `practice:${lessonId}`,
          source: 'lesson',
          score: score.ratio,
          startedAt,
          finishedAt,
          answers: toQuizAnswers(asked, answers).map((a) => ({ ...a, questionId: lessonOf(a.questionId) })),
        });
        await db.bumpActivity({ quizzes: 1 });
        return;
      }
      await db.saveQuizAttempt({ lessonId, source, startedAt, finishedAt, score: fullScore.ratio, answers: toQuizAnswers(questions, answers) });
      for (const [lesson, s] of breakdownByLesson(questions, answers)) {
        if (lesson === lessonId) continue;
        await db.recordEvidence(lesson, isExam ? 'exam' : 'quiz', s.ratio, { via: lessonId, correct: s.correct, total: s.total });
      }
      setPast((p) => ({ attempts: (p?.attempts ?? 0) + 1, best: Math.max(p?.best ?? 0, fullScore.ratio), last: fullScore.ratio }));
    } catch {
      setSaveError(true);
    }
  }

  function check() {
    setMode('checked');
    void record();
    requestAnimationFrame(() => resultRef.current?.focus());
  }

  function retake() {
    setAnswers({});
    setRound(questions.map((q) => q.id));
    setPractice(false);
    setAttempt((n) => n + 1);
    setStartedAt(Date.now());
    setMode('answering');
    setSaveError(false);
    requestAnimationFrame(() => firstQuestionRef.current?.querySelector<HTMLInputElement>('input')?.focus());
  }

  function retryMissed() {
    const missed = asked.filter((q) => !isCorrect(q, answers[q.id])).map((q) => q.id);
    setAnswers((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !missed.includes(id))));
    setRound(missed);
    setPractice(true);
    setAttempt((n) => n + 1);
    setStartedAt(Date.now());
    setMode('answering');
    setSaveError(false);
    requestAnimationFrame(() => firstQuestionRef.current?.querySelector<HTMLInputElement>('input')?.focus());
  }

  const checked = mode === 'checked';
  const band = scoreBand(score.ratio);
  const missed = asked.filter((q) => !isCorrect(q, answers[q.id]));
  const missedConcepts = [...new Set(missed.map((q) => q.concept).filter((c): c is string => !!c && !/^s\d\//.test(c)))];

  return (
    <section className="quiz not-prose" aria-label={title} data-mode={mode}>
      <header className="quiz-head">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-semibold text-fg">{title}</span>
          {practice && <span className="hint">Practice round: only the questions you missed. It does not change your score.</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {past && !checked && (
            <span className="badge badge-outline" title={`${past.attempts} scored ${past.attempts === 1 ? 'attempt' : 'attempts'}`}>
              <History size={12} aria-hidden /> Best {Math.round(past.best * 100)}%
            </span>
          )}
          <span className="code-chip" aria-live="polite">
            {checked ? `${score.correct} / ${score.total} correct` : `${answeredCount} / ${asked.length} answered`}
          </span>
        </div>
      </header>

      {checked && (
        <div ref={resultRef} tabIndex={-1} className="quiz-result" role="status" data-band={band}>
          <div className="quiz-result-score">
            <span className="quiz-result-pct">{Math.round(score.ratio * 100)}%</span>
            <span className="flex flex-col gap-1">
              <span className="text-ui text-fg">
                {score.correct} of {score.total} correct{practice ? ' in this practice round' : ''}.
              </span>
              {!practice && <span className={`badge ${BAND_BADGE[band]} self-start`}>{BAND_LABEL[band]}</span>}
            </span>
          </div>
          {missed.length > 0 ? (
            <p className="text-ui text-fg-muted">
              Read the explanation under each red answer, then retry the {missed.length === 1 ? 'question' : `${missed.length} questions`} you missed.
              {missedConcepts.length > 0 && (
                <span className="quiz-result-concepts">
                  <span className="sr-only">Concepts to review: </span>
                  {missedConcepts.slice(0, 4).map((c) => (
                    <span key={c} className="badge badge-outline">
                      {c}
                    </span>
                  ))}
                  {missedConcepts.length > 4 && <span className="hint">+{missedConcepts.length - 4} more</span>}
                </span>
              )}
            </p>
          ) : (
            <p className="text-ui text-fg-muted">{practice ? 'Every missed question is now answered correctly.' : 'Every answer is correct. The explanations are still worth a skim.'}</p>
          )}
          {saveError && (
            <p className="quiz-save-error" role="alert">
              <CircleAlert size={14} aria-hidden /> This attempt could not be saved on this device (storage is unavailable). Your results are shown but will not count toward mastery.
            </p>
          )}
        </div>
      )}

      <ol className="quiz-list">
        {asked.map((q, qi) => {
          const a = answers[q.id];
          const ok = checked && isCorrect(q, a);
          const name = `${lessonId}-${q.id}-${attempt}`;
          const opts = q.type === 'true-false' ? optionsOf(q) : optionOrder(optionsOf(q), q.id, attempt);
          const chosen = chosenIds(q, a);
          const number = practice ? questions.findIndex((x) => x.id === q.id) + 1 : qi + 1;
          return (
            <li key={`${q.id}-${attempt}`} ref={qi === 0 ? firstQuestionRef : undefined} className="quiz-q" data-result={checked ? (ok ? 'correct' : 'wrong') : undefined}>
              <fieldset>
                <legend className="quiz-prompt">
                  <span className="quiz-num" aria-hidden>
                    {checked ? ok ? <Check size={13} /> : <X size={13} /> : number}
                  </span>
                  <span className="sr-only">
                    Question {number}
                    {checked ? (ok ? ', answered correctly' : ', answered incorrectly') : ''}.
                  </span>
                  <Html html={q.promptHtml} className="quiz-prompt-text" />
                  {q.type === 'multiple' && <span className="hint">Select all that apply.</span>}
                </legend>
                {q.codeHtml && <Html html={q.codeHtml} className="quiz-code" />}
                <div className="quiz-options" role={q.type === 'multiple' ? 'group' : 'radiogroup'}>
                  {opts.map((o, oi) => {
                    const isChosen = chosen.includes(o.id);
                    const state = checked ? (o.correct ? (isChosen ? 'correct' : 'missed') : isChosen ? 'wrong' : 'neutral') : isChosen ? 'chosen' : 'neutral';
                    const inputId = `${name}-${o.id}`;
                    return (
                      <div
                        key={o.id}
                        className="quiz-option"
                        data-state={state === 'missed' ? 'correct' : state}
                        data-missed={state === 'missed' || undefined}
                        onClick={(e) => {
                          // The padding around the label is part of the target too (mouse only; keyboard uses the input).
                          if (e.target === e.currentTarget && !checked) choose(q, o.id);
                        }}
                      >
                        <input
                          id={inputId}
                          type={q.type === 'multiple' ? 'checkbox' : 'radio'}
                          name={name}
                          checked={isChosen}
                          disabled={checked}
                          onChange={() => choose(q, o.id)}
                          aria-describedby={checked && o.explanationHtml ? `${inputId}-why` : undefined}
                        />
                        <span className="quiz-option-body">
                          <label htmlFor={inputId} className="quiz-option-label">
                            {q.type !== 'true-false' && (
                              <span className="quiz-letter" aria-hidden>
                                {LETTERS[oi]}
                              </span>
                            )}
                            <Html as="span" html={o.html} className="quiz-option-text" />
                          </label>
                          {checked && (isChosen || o.correct) && o.explanationHtml && (
                            <span className="quiz-explanation" id={`${inputId}-why`}>
                              <span className="quiz-verdict">
                                {o.correct ? <Check size={13} aria-hidden /> : <X size={13} aria-hidden />}
                                {o.correct ? (isChosen ? 'Correct' : q.type === 'multiple' ? 'Also correct — you did not select it' : 'The correct answer') : 'Your answer — not quite'}
                              </span>
                              <Html html={o.explanationHtml} />
                            </span>
                          )}
                          {checked && !isChosen && !o.correct && o.explanationHtml && (
                            <details className="quiz-why" id={`${inputId}-why`}>
                              <summary>Why not this one?</summary>
                              <Html html={o.explanationHtml} />
                            </details>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {checked && !ok && (q.misconception || (q.concept && !/^s\d\//.test(q.concept))) && (
                  <p className="quiz-tags">
                    {q.concept && !/^s\d\//.test(q.concept) && <span className="badge badge-outline">Concept: {q.concept}</span>}
                    {q.misconception && (
                      <span className="quiz-misconception">
                        <span className="eyebrow">Common misconception</span> {q.misconception}
                      </span>
                    )}
                  </p>
                )}
              </fieldset>
            </li>
          );
        })}
      </ol>

      <footer className="quiz-foot">
        {checked ? (
          <>
            <p className="hint">{isExam ? 'Exam attempts are saved; retakes reshuffle the options.' : 'Retaking reshuffles the options so you recall the idea, not the position.'}</p>
            <div className="flex flex-wrap gap-2">
              {missed.length > 0 && (
                <button type="button" className="btn btn-primary btn-sm" onClick={retryMissed}>
                  <RotateCcw size={13} aria-hidden /> Retry {missed.length === 1 ? 'the missed question' : `${missed.length} missed`}
                </button>
              )}
              <button type="button" className={`btn btn-sm ${missed.length ? 'btn-secondary' : 'btn-primary'}`} onClick={retake}>
                <Shuffle size={13} aria-hidden /> Retake {isExam ? 'exam' : 'quiz'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="hint">
              {answeredCount < asked.length ? `${asked.length - answeredCount} unanswered ${asked.length - answeredCount === 1 ? 'question counts' : 'questions count'} as wrong. ` : ''}
              Explanations for every option appear after you check.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={check} disabled={answeredCount === 0}>
              Check answers
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
