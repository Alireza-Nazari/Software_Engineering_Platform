/**
 * Lesson-end panel: the learner's evidence for this lesson, the full mastery ladder and the
 * next concrete step, plus a "done reading" mark that is explicitly NOT mastery.
 * Mounted by src/panels/lesson-end/10-data-evidence.astro. Owner: data.
 */
import { CheckCheck, BookCheck } from 'lucide-react';
import { MASTERY_LABELS } from '../../contracts/lesson';
import type { MasteryResult } from '../../lib/mastery';
import type { ProgressRecord } from '../../lib/db/schema';
import { useStoreQuery, formatMinutes, announce } from './hooks';
import { MasteryLadder, MasteryPips } from './MasteryLadder';
import './data.css';

interface Data {
  mastery: MasteryResult;
  progress?: ProgressRecord;
  minutes: number;
}

export default function MasteryEvidence({ lessonId }: { lessonId: string }) {
  const [state] = useStoreQuery<Data>(
    async () => {
      const [{ gatherMasteryInput }, { computeMastery }, { getProgress }] = await Promise.all([import('../../lib/progress'), import('../../lib/mastery'), import('../../lib/db')]);
      const input = await gatherMasteryInput(lessonId);
      return { mastery: computeMastery(input), progress: await getProgress(lessonId), minutes: input.minutes };
    },
    [lessonId],
    (d) => !d.lessonId || d.lessonId === lessonId,
  );

  if (state.status === 'loading')
    return (
      <section className="dm-panel" aria-busy="true" aria-label="Your evidence for this lesson">
        <div className="skeleton h-6 w-48" />
        <div className="skeleton h-24 w-full" />
      </section>
    );
  if (state.status === 'error')
    return (
      <section className="dm-panel" aria-label="Your evidence for this lesson">
        <p className="hint" role="alert">
          Progress is unavailable: this browser is blocking on-device storage (private mode?). Lessons still work; nothing is recorded.
        </p>
      </section>
    );

  const { mastery, progress, minutes } = state.data;
  const done = !!progress?.markedDoneAt;
  const f = mastery.facts;

  async function toggleDone() {
    const { setMarkedDone } = await import('../../lib/progress');
    await setMarkedDone(lessonId, !done);
    announce(done ? 'Unmarked as read' : 'Marked as read. Mastery still needs evidence.');
  }

  return (
    <section className="dm-panel" aria-labelledby="dm-panel-title">
      <div className="dm-panel-head">
        <div className="grid gap-1">
          <p className="eyebrow" id="dm-panel-title">
            Your evidence for this lesson
          </p>
          <div className="dm-panel-level">
            <span className="mastery-badge" data-level={mastery.level}>
              <MasteryPips level={mastery.level} />
              <span>{MASTERY_LABELS[mastery.level]}</span>
            </span>
            {mastery.nextLevel && <span className="hint">Next: {MASTERY_LABELS[mastery.nextLevel]}</span>}
          </div>
        </div>
        <button type="button" className={done ? 'btn btn-secondary btn-sm' : 'btn btn-ghost btn-sm'} aria-pressed={done} onClick={toggleDone} disabled={!progress}>
          {done ? <CheckCheck size={15} aria-hidden /> : <BookCheck size={15} aria-hidden />}
          {done ? 'Read' : 'Mark as read'}
        </button>
      </div>
      <div className="dm-panel-grid">
        <MasteryLadder result={mastery} />
        <dl className="dm-facts">
          <div className="dm-fact">
            <dt>Active time</dt>
            <dd>{formatMinutes(minutes)}</dd>
          </div>
          <div className="dm-fact">
            <dt>Best quiz score</dt>
            <dd>{f.bestQuiz === null ? '—' : `${Math.round(f.bestQuiz * 100)}%`}</dd>
          </div>
          <div className="dm-fact">
            <dt>Exercises passing</dt>
            <dd>
              {f.exercisesPassing} <span className="hint">of {f.exercisesAttempted} tried</span>
            </dd>
          </div>
          <div className="dm-fact">
            <dt>Successful recalls</dt>
            <dd>{f.successfulRecalls}</dd>
          </div>
          <p className="hint col-span-2">“Mark as read” is a reading bookmark for you. It never changes mastery, which only grows from quiz, exercise, checklist and review evidence.</p>
        </dl>
      </div>
    </section>
  );
}
