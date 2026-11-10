/**
 * Settings → Storage: how much this origin uses (StorageManager estimate), whether storage is
 * persistent (and a button to request it), and record counts per learner table. Owner: data.
 */
import { useEffect, useState } from 'react';
import { HardDrive, ShieldCheck, ShieldAlert, RefreshCw } from 'lucide-react';
import type { TableName } from '../../../lib/db/schema';
import { TABLE_LABELS } from '../../../lib/backup/merge';
import { formatBytes, useStoreQuery, announce } from '../hooks';
import '../data.css';
import '../data-pages.css';

interface Estimate {
  usage: number;
  quota: number;
  details?: Record<string, number>;
}

const SHOWN: TableName[] = ['progress', 'evidence', 'notes', 'highlights', 'bookmarks', 'flashcards', 'reviews', 'quizAttempts', 'exerciseAttempts', 'playgroundFiles', 'activity', 'milestones'];

export default function StorageSettings() {
  const [estimate, setEstimate] = useState<Estimate | null | undefined>(undefined);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [counts, reload] = useStoreQuery<Record<TableName, number>>(() => import('../../../lib/backup').then(({ tableCounts }) => tableCounts()), []);

  async function refresh() {
    try {
      if (!navigator.storage?.estimate) {
        setEstimate(null);
        return;
      }
      const e = (await navigator.storage.estimate()) as StorageEstimate & { usageDetails?: Record<string, number> };
      setEstimate({ usage: e.usage ?? 0, quota: e.quota ?? 0, details: e.usageDetails });
      setPersisted(navigator.storage.persisted ? await navigator.storage.persisted() : null);
    } catch {
      setEstimate(null);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function requestPersist() {
    if (!navigator.storage?.persist) return;
    const ok = await navigator.storage.persist();
    setPersisted(ok);
    announce(ok ? 'Storage is now persistent' : 'The browser declined persistent storage');
  }

  const pct = estimate && estimate.quota ? Math.min(100, (estimate.usage / estimate.quota) * 100) : 0;
  const total = counts.status === 'ready' ? SHOWN.reduce((s, t) => s + (counts.data[t] ?? 0), 0) : 0;

  return (
    <div className="ds-stack">
      <div className="ds-usage">
        <span className="ds-tile-icon" aria-hidden>
          <HardDrive size={18} />
        </span>
        <div className="grid gap-2 min-w-0 flex-1">
          {estimate === undefined ? (
            <div className="skeleton h-5 w-56" />
          ) : estimate === null ? (
            <p className="hint">This browser does not report storage usage.</p>
          ) : (
            <>
              <p className="ds-usage-line">
                <strong>{formatBytes(estimate.usage)}</strong> used <span className="hint">of about {formatBytes(estimate.quota)} available to the academy</span>
              </p>
              <div className="progress" role="progressbar" aria-label="Storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
                <span style={{ '--value': `${Math.max(pct, estimate.usage ? 0.5 : 0)}%` } as React.CSSProperties} />
              </div>
              {estimate.details && (
                <p className="hint">
                  {Object.entries(estimate.details)
                    .filter(([, v]) => v > 0)
                    .map(([k, v]) => `${k === 'indexedDB' ? 'Learner data' : k === 'caches' ? 'Offline files' : k === 'serviceWorkerRegistrations' ? 'Service worker' : k} ${formatBytes(v)}`)
                    .join(' · ')}
                </p>
              )}
            </>
          )}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Refresh storage usage"
          onClick={() => {
            void refresh();
            reload();
          }}
        >
          <RefreshCw size={16} aria-hidden />
        </button>
      </div>

      {persisted !== null && (
        <div className="ds-persist" data-ok={persisted || undefined}>
          {persisted ? <ShieldCheck size={16} aria-hidden /> : <ShieldAlert size={16} aria-hidden />}
          <div className="grid gap-1 flex-1">
            <p className="text-ui text-fg">{persisted ? 'Persistent storage is on' : 'Storage may be cleared by the browser'}</p>
            <p className="hint">
              {persisted
                ? 'The browser will not evict your progress and notes when the disk runs low.'
                : 'Under storage pressure, browsers may delete site data that is not marked persistent. Ask for persistence, and keep regular backups.'}
            </p>
          </div>
          {!persisted && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={requestPersist}>
              Make persistent
            </button>
          )}
        </div>
      )}

      <div>
        <p className="label">Learner records on this device</p>
        {counts.status === 'loading' && <div className="skeleton h-24 w-full" />}
        {counts.status === 'error' && (
          <p className="hint" role="alert">
            On-device storage is unavailable in this browser.
          </p>
        )}
        {counts.status === 'ready' && (
          <>
            <ul className="ds-counts ds-counts-wide">
              {SHOWN.map((t) => (
                <li key={t}>
                  <span>{TABLE_LABELS[t]}</span>
                  <span className="ds-count-n">{(counts.data[t] ?? 0).toLocaleString()}</span>
                </li>
              ))}
            </ul>
            <p className="hint mt-2">{total.toLocaleString()} records in total. Deleted notes, highlights and bookmarks are kept as tombstones so a merge can propagate the deletion.</p>
          </>
        )}
      </div>
    </div>
  );
}
