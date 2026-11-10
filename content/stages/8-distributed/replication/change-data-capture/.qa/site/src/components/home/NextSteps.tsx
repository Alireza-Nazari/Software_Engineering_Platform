/**
 * Dashboard panel: recommended next steps, each with the reason it was chosen (SPEC 10.3).
 * Owner: home.
 */
import { ArrowRight, ChevronRight, Dumbbell, Flag, LifeBuoy, Play, RotateCcw, Signpost } from 'lucide-react';
import type { ReactNode } from 'react';
import { href } from '../../lib/paths';
import { recommend, type RecommendationKind } from './model';
import { useLearner } from './useLearner';
import { PanelHead, SkeletonRows } from './ui';

const ICON: Record<RecommendationKind, ReactNode> = {
  review: <RotateCcw size={16} />,
  revisit: <LifeBuoy size={16} />,
  practice: <Dumbbell size={16} />,
  continue: <Play size={16} />,
  next: <ArrowRight size={16} />,
  start: <Flag size={16} />,
};
const KIND_LABEL: Record<RecommendationKind, string> = {
  review: 'Review',
  revisit: 'Revisit a prerequisite',
  practice: 'Practise',
  continue: 'Continue',
  next: 'Next lesson',
  start: 'Start',
};

export default function NextSteps() {
  const state = useLearner({ needIndexForNew: true });
  return (
    <div className="card home-panel" aria-labelledby="home-next-title">
      <PanelHead id="home-next-title" icon={<Signpost size={15} />} title="Recommended next" />
      {state.status === 'loading' && <SkeletonRows rows={3} />}
      {state.status === 'error' && (
        <p className="home-note" role="alert">
          Recommendations need local storage, which this browser is blocking. Start with the first lesson in the curriculum.
        </p>
      )}
      {(state.status === 'ready' || (state.status === 'new' && state.index)) && <List recs={recommend({ index: state.index!, snapshot: state.snapshot })} />}
    </div>
  );
}

function List({ recs }: { recs: ReturnType<typeof recommend> }) {
  if (!recs.length) {
    return <p className="text-ui text-fg-muted">You are all caught up. Pick any stage in the curriculum to keep going.</p>;
  }
  return (
    <ol className="home-recs">
      {recs.map((r, i) => (
        <li key={`${r.kind}-${r.lessonId ?? i}`}>
          <a className="home-rec" href={href(r.path)} data-kind={r.kind}>
            <span className="home-rec-icon" aria-hidden="true">
              {ICON[r.kind]}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="home-rec-kind">
                {KIND_LABEL[r.kind]}
                {r.code && <span className="code-chip"> · {r.code}</span>}
              </span>
              <span className="home-rec-title">{r.title}</span>
              <span className="home-rec-reason">{r.reason}</span>
            </span>
            <ChevronRight size={16} className="home-rec-chevron" aria-hidden="true" />
          </a>
        </li>
      ))}
    </ol>
  );
}
