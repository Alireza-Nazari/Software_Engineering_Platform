/**
 * Dashboard panel: progress per stage, computed from mastery (SPEC 10.1), plus capstone
 * milestone progress. Server-rendered rows; mastery bars fill in once IndexedDB is read.
 * Owner: home.
 */
import { ChevronRight, Layers } from 'lucide-react';
import { countLevels, formatPercent, levelsById, type LevelCounts } from './model';
import { useLearner } from './useLearner';
import { MasteryBar, MasteryLegend, PanelHead } from './ui';

export interface StageRow {
  n: number;
  title: string;
  href: string;
  modules: number;
  lessons: number;
  written: number;
  hours: string;
  provisional: boolean;
  /** Capstone project id and milestone count (0 when its guide is not written yet). */
  projectId: string;
  milestones: number;
}

export default function StageProgress({ stages, projectsHref }: { stages: StageRow[]; projectsHref: string }) {
  const state = useLearner();
  let byStage: Map<number, LevelCounts> | null = null;
  let milestonesDone = new Map<string, number>();
  if (state.status === 'ready') {
    const levels = levelsById(state.snapshot.progress);
    byStage = new Map(stages.map((s) => [s.n, countLevels(state.index.lessons.filter((l) => l.stage === s.n).map((l) => l.id), levels)]));
    for (const m of state.snapshot.milestones) if (m.done) milestonesDone.set(m.projectId, (milestonesDone.get(m.projectId) ?? 0) + 1);
  }
  return (
    <div className="card home-panel" aria-labelledby="home-stages-title">
      <PanelHead
        id="home-stages-title"
        icon={<Layers size={15} />}
        title="Stage progress"
        action={
          <a className="link text-sm" href={projectsHref}>
            Capstone projects
          </a>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 -mt-1 mb-1">
        <p className="text-sm text-fg-subtle">Measured by evidence of mastery, never by pages opened.</p>
        <MasteryLegend />
      </div>
      <ol className="home-stages">
        {stages.map((s) => {
          const c = byStage?.get(s.n);
          const done = milestonesDone.get(s.projectId) ?? 0;
          return (
            <li key={s.n} data-stage={s.n}>
              <a className="home-stage" href={s.href}>
                <span className="stage-tile stage-tile-lg" aria-hidden="true">
                  {s.n}
                </span>
                <span className="home-stage-main">
                  <span className="home-stage-title">
                    <span className="sr-only">Stage {s.n}: </span>
                    {s.title}
                  </span>
                  <span className="home-stage-meta">
                    {s.lessons} lessons · {s.hours} · {s.written} written
                    {s.milestones > 0 && ` · capstone ${done}/${s.milestones}`}
                    {s.provisional && <span className="home-stage-prov"> · provisional plan</span>}
                  </span>
                </span>
                <span className="home-stage-bar">
                  {c ? <MasteryBar counts={c} label={`Stage ${s.n} mastery`} /> : <span className="home-mbar" aria-hidden="true" />}
                  <span className="home-stage-pct" aria-label={c ? `${formatPercent(c.score)} mastery-weighted progress` : undefined}>
                    {c ? formatPercent(c.score) : state.status === 'loading' ? '' : '0%'}
                  </span>
                </span>
                <ChevronRight size={16} className="home-rec-chevron" aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
