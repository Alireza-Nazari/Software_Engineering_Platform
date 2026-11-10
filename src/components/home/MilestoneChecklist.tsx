/**
 * Project milestone checklist with progress stored locally (Dexie `milestones` table,
 * id "<projectId>/<milestoneId>"). Optional per-milestone notes. Owner: home.
 */
import { useEffect, useState } from 'react';
import type { MilestoneRecord } from '../../lib/db/schema';

export interface MilestoneItem {
  id: string;
  title: string;
  /** Pre-rendered HTML of acceptance criteria. */
  acceptance: string[];
}

interface Props {
  projectId: string;
  milestones: MilestoneItem[];
}

type State = { status: 'loading' } | { status: 'ready'; done: Record<string, MilestoneRecord> } | { status: 'error' };

export default function MilestoneChecklist({ projectId, milestones }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let alive = true;
    import('../../lib/db')
      .then(({ getDB }) => getDB().milestones.where('projectId').equals(projectId).toArray())
      .then((rows) => alive && setState({ status: 'ready', done: Object.fromEntries(rows.map((r) => [r.milestoneId, r])) }))
      .catch(() => alive && setState({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [projectId]);

  const toggle = async (milestoneId: string, checked: boolean) => {
    if (state.status !== 'ready') return;
    const t = Date.now();
    const prev = state.done[milestoneId];
    const rec: MilestoneRecord = { ...prev, id: `${projectId}/${milestoneId}`, projectId, milestoneId, done: checked, updatedAt: t };
    if (checked) rec.doneAt = t;
    else delete rec.doneAt;
    setState({ status: 'ready', done: { ...state.done, [milestoneId]: rec } });
    try {
      const { getDB } = await import('../../lib/db');
      await getDB().milestones.put(rec);
      setSaveError(false);
      window.dispatchEvent(new CustomEvent('sea:data-change', { detail: { table: 'milestones' } }));
    } catch {
      setSaveError(true);
    }
  };

  const doneCount = state.status === 'ready' ? milestones.filter((m) => state.done[m.id]?.done).length : 0;
  const pct = milestones.length ? Math.round((doneCount / milestones.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span className="progress flex-1" role="progressbar" aria-label="Milestones done" aria-valuemin={0} aria-valuemax={milestones.length} aria-valuenow={doneCount}>
          <span style={{ ['--value' as string]: `${pct}%` }} />
        </span>
        <span className="text-sm text-fg-muted tabular-nums">
          {state.status === 'loading' ? '…' : `${doneCount} of ${milestones.length}`}
        </span>
      </div>
      {state.status === 'error' && (
        <p className="home-note" role="status">
          This browser blocks local storage, so milestone progress cannot be saved here.
        </p>
      )}
      <ol className="pj-milestones">
        {milestones.map((m, i) => {
          const checked = state.status === 'ready' && !!state.done[m.id]?.done;
          return (
            <li key={m.id}>
              <label className="pj-milestone" data-done={checked || undefined}>
                <input type="checkbox" checked={checked} disabled={state.status !== 'ready'} onChange={(e) => void toggle(m.id, e.currentTarget.checked)} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="pj-milestone-title">
                    <span className="code-chip mr-1.5">M{i + 1}</span>
                    {m.title}
                  </span>
                  {m.acceptance.length > 0 && (
                    <ul className="flex flex-col gap-0.5 text-sm text-fg-muted list-disc pl-4">
                      {m.acceptance.map((a, k) => (
                        <li key={k} dangerouslySetInnerHTML={{ __html: a }} />
                      ))}
                    </ul>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ol>
      {saveError && (
        <p className="text-sm text-danger" role="alert">
          Could not save that change. Try again.
        </p>
      )}
    </div>
  );
}
