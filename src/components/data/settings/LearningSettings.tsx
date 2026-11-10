/**
 * Settings → Learning preferences: daily goal (minutes), new cards per day and the daily review
 * cap. Stored in the Dexie `settings` table (keys from SettingKey); the review team's queue
 * and the dashboard activity panel read them. Owner: data.
 */
import { useEffect, useId, useState } from 'react';
import type { SettingKey } from '../../../lib/db/schema';
import { announce } from '../hooks';
import '../data.css';
import '../data-pages.css';

interface NumberSetting {
  key: SettingKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  presets: number[];
}

const FIELDS: NumberSetting[] = [
  { key: 'learning.dailyGoalMinutes', label: 'Daily goal', hint: 'Active study minutes per day. Drives the goal ring and the activity heatmap.', min: 5, max: 480, step: 5, unit: 'min', presets: [15, 30, 45, 60, 90] },
  { key: 'learning.newCardsPerDay', label: 'New cards per day', hint: 'How many unseen flashcards the review queue introduces each day.', min: 0, max: 200, step: 1, unit: 'cards', presets: [5, 10, 20, 40] },
  { key: 'learning.maxReviewsPerDay', label: 'Review limit per day', hint: 'Upper bound on due reviews shown in one day. Overdue cards wait for tomorrow.', min: 10, max: 2000, step: 10, unit: 'reviews', presets: [50, 100, 200, 500] },
];

export default function LearningSettings() {
  const [values, setValues] = useState<Partial<Record<SettingKey, number>>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    import('../../../lib/db')
      .then(async ({ getSetting }) => {
        const entries = await Promise.all(FIELDS.map(async (f) => [f.key, Number(await getSetting<number>(f.key))] as const));
        setValues(Object.fromEntries(entries));
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  async function save(f: NumberSetting, raw: number) {
    if (!Number.isFinite(raw)) return;
    const v = Math.min(f.max, Math.max(f.min, Math.round(raw / f.step) * f.step));
    setValues((s) => ({ ...s, [f.key]: v }));
    try {
      const { setSetting } = await import('../../../lib/db');
      await setSetting(f.key, v);
      announce(`${f.label} set to ${v} ${f.unit}`);
    } catch {
      setStatus('error');
    }
  }

  if (status === 'error')
    return (
      <p className="hint" role="alert">
        Learning preferences need on-device storage, which this browser is blocking.
      </p>
    );

  return (
    <div className="ds-stack">
      {FIELDS.map((f) => (
        <NumberField key={f.key} field={f} value={values[f.key]} disabled={status !== 'ready'} onSave={(v) => save(f, v)} />
      ))}
    </div>
  );
}

function NumberField({ field: f, value, disabled, onSave }: { field: NumberSetting; value?: number; disabled: boolean; onSave: (v: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string>('');
  useEffect(() => setDraft(value === undefined ? '' : String(value)), [value]);
  return (
    <div className="ds-field">
      <label className="label" htmlFor={id}>
        {f.label}
      </label>
      <p className="hint ds-field-hint" id={`${id}-hint`}>
        {f.hint}
      </p>
      <div className="ds-number-row">
        <div className="ds-number">
          <input
            id={id}
            className="input"
            type="number"
            inputMode="numeric"
            min={f.min}
            max={f.max}
            step={f.step}
            value={draft}
            disabled={disabled}
            aria-describedby={`${id}-hint`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => draft !== '' && Number(draft) !== value && onSave(Number(draft))}
            onKeyDown={(e) => e.key === 'Enter' && onSave(Number(draft))}
          />
          <span className="ds-unit" aria-hidden>
            {f.unit}
          </span>
        </div>
        <div className="ds-presets" role="group" aria-label={`${f.label} presets`}>
          {f.presets.map((p) => (
            <button key={p} type="button" className="btn btn-ghost btn-sm" aria-pressed={value === p} disabled={disabled} onClick={() => onSave(p)}>
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
