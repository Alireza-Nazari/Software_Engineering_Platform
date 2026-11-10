/**
 * "Your progress" card for a stage or module: mastery-weighted progress, a stacked level bar
 * and counts, from IndexedDB. Takes the lesson ids as props (never the plan). Owner: home.
 */
import { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { loadSnapshot, onLearnerDataMaybeChanged } from './learner';
import { countLevels, formatPercent, levelsById, type LevelCounts } from './model';
import { MasteryBar, MasteryLegend } from './ui';

interface Props {
  ids: string[];
  /** "stage" or "module" — used in copy. */
  scope: 'stage' | 'module';
  label: string;
}

export default function MasterySummary({ ids, scope, label }: Props) {
  const [counts, setCounts] = useState<LevelCounts | null | 'error'>(null);
  useEffect(() => {
    let alive = true;
    const run = (force = false) =>
      loadSnapshot(force)
        .then((s) => alive && setCounts(countLevels(ids, levelsById(s.progress))))
        .catch(() => alive && setCounts('error'));
    void run();
    const off = onLearnerDataMaybeChanged(() => void run(true));
    return () => {
      alive = false;
      off();
    };
  }, [ids]);

  const started = counts && counts !== 'error' ? counts.total - counts.counts.none : 0;
  const strong = counts && counts !== 'error' ? counts.counts.proficient + counts.counts.mastered : 0;
  return (
    <div className="card home-panel" aria-labelledby="ms-title">
      <div className="home-panel-head">
        <h2 id="ms-title" className="home-panel-title">
          <span className="home-panel-icon" aria-hidden="true">
            <Gauge size={15} />
          </span>
          Your progress in this {scope}
        </h2>
        {counts && counts !== 'error' && started > 0 && <span className="text-sm font-medium text-fg tabular-nums">{formatPercent(counts.score)} mastery</span>}
      </div>
      {counts === null && <span className="skeleton block h-2 w-full" aria-hidden="true" />}
      {counts === 'error' && <p className="text-sm text-fg-muted">Progress is unavailable because this browser blocks local storage.</p>}
      {counts && counts !== 'error' && started === 0 && (
        <p className="text-sm text-fg-muted leading-relaxed">
          Not started yet. Open a lesson and work through its quiz, exercises and cards; mastery here grows from that evidence, never from pages opened.
        </p>
      )}
      {counts && counts !== 'error' && started > 0 && (
        <>
          <MasteryBar counts={counts} label={label} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-fg-muted">
              {started} of {counts.total} lessons started · {strong} proficient or better
            </p>
            <MasteryLegend />
          </div>
        </>
      )}
    </div>
  );
}
