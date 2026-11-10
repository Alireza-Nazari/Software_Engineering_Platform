/**
 * Mastery self-checklist island (SPEC 10.1: "mastery self-checklist done" is Proficient
 * evidence). Persists in ProgressRecord.checklist and records checklist evidence with the
 * outcome total so the engine knows when the list is complete.
 * OWNER: data. Contract: MasteryChecklistIslandProps.
 */
import { useEffect, useState } from 'react';
import type { MasteryChecklistIslandProps } from '../../contracts/islands';
import './data.css';

const DIMENSION_LABEL: Record<string, string> = {
  recognize: 'Recognize',
  explain: 'Explain',
  implement: 'Implement',
  debug: 'Debug',
  design: 'Design',
  evaluate: 'Evaluate',
};

export default function MasteryChecklist({ lessonId, outcomes }: MasteryChecklistIslandProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    let off: (() => void) | undefined;
    const load = () =>
      import('../../lib/db')
        .then(({ getProgress }) => getProgress(lessonId))
        .then((p) => alive && setChecked(p?.checklist ?? {}))
        .catch(() => undefined);
    load();
    import('../../lib/db')
      .then(({ onDataChange }) => {
        if (alive) off = onDataChange((d) => (d.table === '*' || (d.table === 'progress' && d.lessonId === lessonId)) && load());
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      off?.();
    };
  }, [lessonId]);

  async function toggle(key: string, value: boolean) {
    setChecked((c) => ({ ...c, [key]: value }));
    try {
      const { setChecklistItem } = await import('../../lib/db');
      await setChecklistItem(lessonId, key, value, outcomes.length);
      setError(false);
    } catch {
      setChecked((c) => ({ ...c, [key]: !value }));
      setError(true);
    }
  }

  if (!outcomes.length) return null;
  const done = outcomes.filter((o) => checked[o.key]).length;
  const complete = done === outcomes.length;
  return (
    <section className="mastery-checklist not-prose" aria-labelledby={`mc-${lessonId}`}>
      <header className="flex items-center justify-between gap-3">
        <span className="font-semibold text-fg" id={`mc-${lessonId}`}>
          I can…
        </span>
        <span className={complete ? 'badge badge-success' : 'code-chip'} aria-label={`${done} of ${outcomes.length} checked`}>
          {done} / {outcomes.length}
        </span>
      </header>
      <div className="progress" aria-hidden>
        <span style={{ '--value': `${(done / outcomes.length) * 100}%` } as React.CSSProperties} />
      </div>
      <ul>
        {outcomes.map((o) => (
          <li key={o.key}>
            <label className="mastery-item">
              <input type="checkbox" checked={!!checked[o.key]} onChange={(e) => toggle(o.key, e.target.checked)} />
              <span className="badge badge-outline mastery-dim">{DIMENSION_LABEL[o.dimension] ?? o.dimension}</span>
              <span className="mastery-text" dangerouslySetInnerHTML={{ __html: o.html }} />
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p className="hint text-danger" role="alert">
          Could not save on this device (storage may be blocked in private browsing).
        </p>
      )}
      <p className="hint">Checking items is honest self-assessment. Proficient also needs 80% on the quiz and passing exercises; Mastered needs spaced-review recall and the stage exam.</p>
    </section>
  );
}
