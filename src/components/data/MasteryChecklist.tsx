/**
 * Mastery self-checklist island (SPEC 10.1: "mastery self-checklist done" is Proficient
 * evidence). OWNER: data — replace in place; keep MasteryChecklistIslandProps.
 * Foundation minimal version: checkboxes persisted in ProgressRecord.checklist.
 */
import { useEffect, useState } from 'react';
import type { MasteryChecklistIslandProps } from '../../contracts/islands';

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

  useEffect(() => {
    let alive = true;
    import('../../lib/db')
      .then(({ getProgress }) => getProgress(lessonId))
      .then((p) => alive && p && setChecked(p.checklist))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [lessonId]);

  async function toggle(key: string, value: boolean) {
    setChecked((c) => ({ ...c, [key]: value }));
    try {
      const { setChecklistItem } = await import('../../lib/db');
      await setChecklistItem(lessonId, key, value);
    } catch {
      /* storage unavailable */
    }
  }

  if (!outcomes.length) return null;
  const done = outcomes.filter((o) => checked[o.key]).length;
  return (
    <section className="mastery-checklist not-prose" aria-label="Mastery checklist">
      <header className="flex items-center justify-between gap-3">
        <span className="font-semibold text-fg">I can…</span>
        <span className="code-chip">
          {done} / {outcomes.length}
        </span>
      </header>
      <ul>
        {outcomes.map((o) => (
          <li key={o.key}>
            <label className="mastery-item">
              <input type="checkbox" checked={!!checked[o.key]} onChange={(e) => toggle(o.key, e.target.checked)} />
              <span className="badge badge-outline mastery-dim">{DIMENSION_LABEL[o.dimension]}</span>
              <span className="mastery-text" dangerouslySetInnerHTML={{ __html: o.html }} />
            </label>
          </li>
        ))}
      </ul>
      <p className="hint">Checking items is honest self-assessment. Mastery also needs quiz, exercise and spaced-review evidence.</p>
    </section>
  );
}
