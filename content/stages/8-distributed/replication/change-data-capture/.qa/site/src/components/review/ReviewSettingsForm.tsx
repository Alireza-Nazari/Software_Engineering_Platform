/**
 * Review preferences (SPEC 9 §13 "new cards per day"): new cards per day, maximum reviews
 * per day, desired retention, and auto-adding cards from opened lessons. Used on /review and
 * on the settings page panel. OWNER: review.
 */
import { useEffect, useId, useState } from 'react';
import { Check } from 'lucide-react';
import { DEFAULT_REVIEW_SETTINGS, type ReviewSettings } from '../../lib/srs/types';
import { loadSrsStore } from './shared';

const RETENTION_STEPS = [0.8, 0.85, 0.9, 0.93, 0.95];

export default function ReviewSettingsForm({ onSaved }: { onSaved?: () => void }) {
  const id = useId();
  const [s, setS] = useState<ReviewSettings | null>(null);
  const [state, setState] = useState<'idle' | 'saved' | 'error' | 'unavailable'>('idle');

  useEffect(() => {
    loadSrsStore()
      .then((m) => m.getReviewSettings())
      .then(setS)
      .catch(() => setState('unavailable'));
  }, []);

  if (state === 'unavailable') return <p className="hint">Review settings need browser storage, which is unavailable here.</p>;
  if (!s) return <div className="skeleton h-40 w-full" aria-busy="true" />;

  async function save(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const m = await loadSrsStore();
      await m.saveReviewSettings(s!);
      setS(await m.getReviewSettings());
      setState('saved');
      onSaved?.();
    } catch {
      setState('error');
    }
  }
  const set = (patch: Partial<ReviewSettings>) => (setS({ ...s, ...patch }), setState('idle'));

  return (
    <form className="review-settings" onSubmit={save}>
      <div className="review-settings-grid">
        <div>
          <label className="label" htmlFor={`${id}-new`}>
            New cards per day
          </label>
          <input id={`${id}-new`} className="input" type="number" inputMode="numeric" min={0} max={500} value={s.newCardsPerDay} onChange={(e) => set({ newCardsPerDay: Number(e.target.value) })} aria-describedby={`${id}-new-h`} />
          <p id={`${id}-new-h`} className="hint mt-1">
            Each new card adds about 5–10 reviews over the next month. Default {DEFAULT_REVIEW_SETTINGS.newCardsPerDay}.
          </p>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-max`}>
            Maximum reviews per day
          </label>
          <input id={`${id}-max`} className="input" type="number" inputMode="numeric" min={0} max={9999} value={s.maxReviewsPerDay} onChange={(e) => set({ maxReviewsPerDay: Number(e.target.value) })} aria-describedby={`${id}-max-h`} />
          <p id={`${id}-max-h`} className="hint mt-1">
            Extra due cards wait until tomorrow. Default {DEFAULT_REVIEW_SETTINGS.maxReviewsPerDay}.
          </p>
        </div>
        <div>
          <label className="label" htmlFor={`${id}-ret`}>
            Target recall
          </label>
          <select id={`${id}-ret`} className="select" value={String(s.desiredRetention)} onChange={(e) => set({ desiredRetention: Number(e.target.value) })} aria-describedby={`${id}-ret-h`}>
            {[...new Set([...RETENTION_STEPS, s.desiredRetention])].sort((a, b) => a - b).map((r) => (
              <option key={r} value={String(r)}>
                {Math.round(r * 100)}%{r === 0.9 ? ' (recommended)' : ''}
              </option>
            ))}
          </select>
          <p id={`${id}-ret-h`} className="hint mt-1">
            The chance you still remember a card when it comes due. Higher means more reviews.
          </p>
        </div>
        <div className="review-settings-toggle">
          <label className="flex items-start gap-2 text-ui text-fg">
            <input type="checkbox" className="mt-1" checked={s.autoAddCards} onChange={(e) => set({ autoAddCards: e.target.checked })} />
            <span>
              Add cards from lessons I open
              <span className="hint block">Each lesson's key points join your deck when you open it. New cards still respect the daily limit.</span>
            </span>
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary btn-sm">
          Save preferences
        </button>
        {state === 'saved' && (
          <span className="hint inline-flex items-center gap-1" role="status">
            <Check size={13} aria-hidden /> Saved
          </span>
        )}
        {state === 'error' && (
          <span className="field-error" role="alert">
            Could not save. Browser storage may be full or blocked.
          </span>
        )}
      </div>
    </form>
  );
}
