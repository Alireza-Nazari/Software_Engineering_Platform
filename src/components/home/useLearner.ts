/**
 * React hook over the memoized learner snapshot (+ lesson index when the learner has data).
 * Status "loading" renders skeletons, "error" a designed fallback (IndexedDB blocked, e.g.
 * some private windows). Owner: home.
 */
import { useEffect, useState } from 'react';
import { loadLessonIndex, loadSnapshot, onLearnerDataMaybeChanged } from './learner';
import { isNewLearner, type LearnerSnapshot } from './model';
import type { LessonIndex } from './lesson-index';

export type LearnerState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'new'; snapshot: LearnerSnapshot; index?: LessonIndex }
  | { status: 'ready'; snapshot: LearnerSnapshot; index: LessonIndex };

export function useLearner(opts: { needIndexForNew?: boolean } = {}): LearnerState {
  const [state, setState] = useState<LearnerState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    let first = true;
    const run = async () => {
      try {
        const snapshot = await loadSnapshot(!first);
        first = false;
        if (isNewLearner(snapshot)) {
          const index = opts.needIndexForNew ? await loadLessonIndex() : undefined;
          if (alive) setState({ status: 'new', snapshot, index });
          return;
        }
        const index = await loadLessonIndex();
        if (alive) setState({ status: 'ready', snapshot, index });
      } catch (e) {
        if (alive) setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      }
    };
    void run();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onLearnerDataMaybeChanged(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void run(), 150);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      off();
    };
  }, []);
  return state;
}
