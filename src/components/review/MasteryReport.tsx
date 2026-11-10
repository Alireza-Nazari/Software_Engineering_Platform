/**
 * Mastery report island (SPEC 9 §9, 10.3): evidence per lesson, gaps by concept and
 * misconception, and recommendations with their reasons. Reads only local data.
 * `variant="summary"` shows totals + the top recommendations (assessments overview, dashboard).
 * OWNER: review.
 */
import { useEffect, useState } from 'react';
import { ArrowRight, CircleAlert, ClipboardCheck, Compass } from 'lucide-react';
import { MASTERY_LABELS, type MasteryLevel } from '../../contracts/lesson';
import { buildMasteryReport, type MasteryReport as Report, type ReportLesson } from '../../lib/assessment/report';
import { href } from '../../lib/paths';
import { loadDb } from './shared';

interface Props {
  lessons: ReportLesson[];
  /** Written lessons in curriculum order, for "continue". */
  order: { id: string; code: string; title: string; href: string }[];
  variant?: 'full' | 'summary';
}

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`);

export default function MasteryReport({ lessons, order, variant = 'full' }: Props) {
  const [report, setReport] = useState<Report | null>(null);
  const [levels, setLevels] = useState<Map<string, MasteryLevel>>(new Map());
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    (async () => {
      try {
        const { getDB } = await loadDb();
        const db = getDB();
        const [quizAttempts, exerciseAttempts, cards, progress] = await Promise.all([db.quizAttempts.toArray(), db.exerciseAttempts.toArray(), db.flashcards.toArray(), db.progress.toArray()]);
        const opened = new Set(progress.map((p) => p.lessonId));
        const nextLesson = order.find((l) => !opened.has(l.id)) ?? undefined;
        setLevels(new Map(progress.map((p) => [p.lessonId, p.level])));
        setReport(buildMasteryReport({ lessons, quizAttempts, exerciseAttempts, cards: cards.filter((c) => !c.deletedAt), now: Date.now(), href, nextLesson }));
        setState('ready');
      } catch {
        setState('error');
      }
    })();
  }, [lessons, order]);

  if (state === 'error') {
    return (
      <div className="empty-state" role="alert">
        <span className="empty-state-icon" aria-hidden>
          <CircleAlert size={20} />
        </span>
        <p className="text-md font-semibold text-fg">The report could not read your progress</p>
        <p className="max-w-[52ch] text-ui text-fg-muted">Your evidence lives in this browser's storage, which is unavailable right now (private window or blocked site data).</p>
      </div>
    );
  }
  if (!report) {
    return (
      <div className="report" aria-busy="true">
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-40 w-full" />
      </div>
    );
  }

  const byId = new Map(lessons.map((l) => [l.id, l]));
  const t = report.totals;
  const empty = t.quizAttempts === 0 && t.exerciseAttempts === 0 && report.lessons.length === 0;

  const recs = variant === 'summary' ? report.recommendations.slice(0, 3) : report.recommendations;
  const recList = (
    <ol className="report-recs">
      {recs.map((r, i) => (
        <li key={`${r.kind}-${r.lessonId ?? i}`} className="report-rec" data-kind={r.kind}>
          <a href={r.href} className="report-rec-link">
            <span className="report-rec-main">
              <span className="report-rec-title">{r.title}</span>
              <span className="report-rec-reason">{r.reason}</span>
            </span>
            <ArrowRight size={15} aria-hidden className="report-rec-arrow" />
          </a>
        </li>
      ))}
    </ol>
  );

  if (empty) {
    return (
      <div className="report">
        <div className="empty-state empty-state-plain report-empty">
          <span className="empty-state-icon" aria-hidden>
            <ClipboardCheck size={20} />
          </span>
          <p className="text-md font-semibold text-fg">No evidence yet</p>
          <p className="max-w-[56ch] text-ui text-fg-muted">The report is built from what you do, never from pages you open: quiz answers, exercise attempts and flashcard reviews. Take a lesson quiz and your strengths and gaps appear here.</p>
          {report.recommendations.length > 0 && <div className="w-full max-w-xl text-left">{recList}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="report">
      <dl className="report-totals">
        <div>
          <dt>Lessons with evidence</dt>
          <dd>{t.lessonsWithEvidence}</dd>
        </div>
        <div>
          <dt>Quizzes at 80%+</dt>
          <dd>{t.proficientQuizzes}</dd>
        </div>
        <div>
          <dt>Open misses</dt>
          <dd data-tone={t.openMisses ? 'warn' : undefined}>{t.openMisses}</dd>
        </div>
        <div>
          <dt>Cards due</dt>
          <dd>{t.dueCards}</dd>
        </div>
      </dl>

      <section className="report-block" aria-labelledby="report-next">
        <h2 id="report-next" className="report-h">
          <Compass size={16} aria-hidden /> What to study next
        </h2>
        {recs.length ? recList : <p className="hint">No gaps found. Keep reviewing your cards as they come due.</p>}
        {variant === 'summary' && report.recommendations.length > 3 && (
          <a className="link text-ui" href={href('/assessments/report/')}>
            See all {report.recommendations.length} recommendations and the full report
          </a>
        )}
      </section>

      {variant === 'full' && (
        <>
          {(report.concepts.length > 0 || report.misconceptions.length > 0) && (
            <section className="report-block" aria-labelledby="report-gaps">
              <h2 id="report-gaps" className="report-h">
                Gaps by concept
              </h2>
              <p className="hint">“Open” counts questions whose most recent answer was wrong. Answer them correctly in a later attempt to close them.</p>
              <div className="report-gaps">
                {report.concepts.length > 0 && <GapTable title="Concepts" rows={report.concepts} byId={byId} />}
                {report.misconceptions.length > 0 && <GapTable title="Misconceptions" rows={report.misconceptions} byId={byId} />}
              </div>
            </section>
          )}

          <section className="report-block" aria-labelledby="report-lessons">
            <h2 id="report-lessons" className="report-h">
              Evidence by lesson
            </h2>
            <div className="report-table-wrap">
              <table className="table report-table">
                <thead>
                  <tr>
                    <th scope="col">Lesson</th>
                    <th scope="col">Level</th>
                    <th scope="col">Quiz best / last</th>
                    <th scope="col">Exercises</th>
                    <th scope="col">Cards</th>
                    <th scope="col">Open misses</th>
                  </tr>
                </thead>
                <tbody>
                  {report.lessons.map((l) => {
                    const meta = byId.get(l.lessonId)!;
                    const level = levels.get(l.lessonId) ?? 'none';
                    return (
                      <tr key={l.lessonId}>
                        <td>
                          <a className="report-lesson" href={meta.href} data-stage={meta.stage}>
                            <span className="stage-tile">{meta.stage}</span>
                            <span className="min-w-0">
                              <span className="code-chip block">{meta.code}</span>
                              <span className="text-fg">{meta.title}</span>
                            </span>
                          </a>
                        </td>
                        <td>
                          <span className="badge badge-outline">{MASTERY_LABELS[level]}</span>
                        </td>
                        <td className="tabular-nums">
                          <span data-tone={l.bestQuiz !== null && l.bestQuiz < 0.8 ? 'warn' : undefined}>{pct(l.bestQuiz)}</span> <span className="hint">/ {pct(l.lastQuiz)}</span>
                        </td>
                        <td className="tabular-nums">
                          {l.exercisesPassed}/{l.exercisesTotal}
                          {l.failingExercises.length > 0 && <span className="hint block">{l.failingExercises.length} failing</span>}
                        </td>
                        <td className="tabular-nums">
                          {l.cards ? (
                            <>
                              {l.cards.retained}/{l.cards.cards} retained
                              {l.cards.lapses > 0 && <span className="hint block">{l.cards.lapses} lapses</span>}
                            </>
                          ) : (
                            <span className="hint">—</span>
                          )}
                        </td>
                        <td className="tabular-nums">{l.openMisses || <span className="hint">0</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="hint">Levels come from the mastery engine and need evidence: 60% on the quiz for Practiced, 80% plus passing coding exercises and the self-checklist for Proficient, and successful spaced reviews over at least a week plus stage-exam questions for Mastered.</p>
          </section>
        </>
      )}
    </div>
  );
}

function GapTable({ title, rows, byId }: { title: string; rows: Report['concepts']; byId: Map<string, ReportLesson> }) {
  return (
    <div className="report-table-wrap">
      <table className="table report-table">
        <caption className="report-caption">{title}</caption>
        <thead>
          <tr>
            <th scope="col">{title === 'Concepts' ? 'Concept' : 'Misconception'}</th>
            <th scope="col">Open</th>
            <th scope="col">Missed</th>
            <th scope="col">Lessons</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 15).map((g) => (
            <tr key={g.key}>
              <td className="text-fg">{g.key}</td>
              <td className="tabular-nums" data-tone={g.open ? 'warn' : undefined}>
                {g.open}
              </td>
              <td className="tabular-nums">{g.total}</td>
              <td>
                {g.lessons.map((id) => {
                  const l = byId.get(id);
                  return l ? (
                    <a key={id} className="link code-chip mr-2" href={l.href}>
                      {l.code}
                    </a>
                  ) : null;
                })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
