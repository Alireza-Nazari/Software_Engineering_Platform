/**
 * Dashboard panel: weak topics (quiz misses, card lapses, failing exercises) with counts of
 * mastered and in-progress lessons. Owner: home.
 */
import { CircleCheckBig, Target } from 'lucide-react';
import { href } from '../../lib/paths';
import { describeWeakness, levelRank, levelsById, weakSignals } from './model';
import { useLearner } from './useLearner';
import { PanelHead, SkeletonRows } from './ui';

export default function WeakTopics() {
  const state = useLearner();
  return (
    <div className="card home-panel" aria-labelledby="home-weak-title">
      <PanelHead id="home-weak-title" icon={<Target size={15} />} title="Topics to strengthen" />
      {state.status === 'loading' && <SkeletonRows rows={2} />}
      {(state.status === 'new' || state.status === 'error') && (
        <div className="home-empty">
          <p className="font-medium text-fg">Nothing to strengthen yet</p>
          <p>Topics appear here after quizzes, exercises and card reviews show where recall is shaky, with the reason for each.</p>
        </div>
      )}
      {state.status === 'ready' && <Body {...state} />}
    </div>
  );
}

function Body({ snapshot, index }: Extract<ReturnType<typeof useLearner>, { status: 'ready' }>) {
  const weak = weakSignals(snapshot).filter((w) => index.byId.has(w.lessonId)).slice(0, 5);
  const levels = levelsById(snapshot.progress);
  let mastered = 0;
  let pending = 0;
  for (const l of levels.values()) {
    if (l === 'mastered') mastered++;
    else if (levelRank(l) < levelRank('proficient')) pending++;
  }
  return (
    <div className="flex flex-col gap-4">
      <dl className="home-mini-stats">
        <div>
          <dt>Mastered</dt>
          <dd>{mastered}</dd>
        </div>
        <div>
          <dt>In progress</dt>
          <dd>{pending}</dd>
        </div>
        <div>
          <dt>Weak</dt>
          <dd>{weak.length}</dd>
        </div>
      </dl>
      {weak.length === 0 ? (
        <div className="home-empty">
          <CircleCheckBig size={18} className="text-success" aria-hidden="true" />
          <p className="font-medium text-fg">No weak spots right now</p>
          <p>Every quiz, card and exercise you have tried is in good shape.</p>
        </div>
      ) : (
        <ul className="home-weak">
          {weak.map((w) => {
            const l = index.byId.get(w.lessonId)!;
            return (
              <li key={w.lessonId}>
                <a href={href(l.path)} className="home-weak-row" data-stage={l.stage}>
                  <span className="stage-tile" aria-hidden="true">
                    {l.stage}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="home-weak-title">
                      <span className="code-chip">{l.code}</span> {l.title}
                    </span>
                    <span className="text-sm text-fg-subtle">{describeWeakness(w)}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
