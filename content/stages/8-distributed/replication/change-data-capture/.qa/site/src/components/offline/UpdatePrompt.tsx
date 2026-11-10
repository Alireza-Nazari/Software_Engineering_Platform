/**
 * Bottom-corner notices: "Update available" (reload to activate the waiting worker) and,
 * once after the first install, "Ready to work offline". After an update it also refreshes,
 * in the background, the stages the learner had fully downloaded (only changed files).
 * Mounted on every page by BodyExtras.astro. Owner: offline.
 */
import { useEffect, useState } from 'react';
import { CloudCheck, RefreshCw, X } from 'lucide-react';
import { href } from '../../lib/paths';
import { useOfflineState } from './lib/use-offline';
import { applyUpdate, dismissReadyNotice } from './lib/sw-client';
import { loadManifest } from './lib/manifest';
import { enqueue, getAllStatuses } from './lib/packages';
import './offline.css';

const REFRESH_KEY = 'sea:offline-refreshed';

/** Re-fetches changed files of packages that were complete under a previous build. */
async function refreshStalePackages(): Promise<void> {
  const manifest = await loadManifest();
  try {
    if (sessionStorage.getItem(REFRESH_KEY) === manifest.version) return;
    sessionStorage.setItem(REFRESH_KEY, manifest.version);
  } catch {
    /* no sessionStorage: refresh anyway, it is idempotent */
  }
  const statuses = await getAllStatuses(manifest);
  const stale = manifest.packages.filter((p) => p.kind !== 'app' && statuses.get(p.key)?.state === 'stale');
  if (stale.length) enqueue(manifest, stale);
}

export default function UpdatePrompt() {
  const { state, mounted } = useOfflineState();
  const [laterFor, setLaterFor] = useState(false);

  useEffect(() => {
    if (!mounted || state.status !== 'ready' || !state.online || !navigator.serviceWorker?.controller) return;
    const run = () => void refreshStalePackages().catch(() => {});
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 2000);
  }, [mounted, state.status, state.online]);

  // On phones the notice is dismissed on its own after a few seconds so it never lingers over content.
  useEffect(() => {
    if (!mounted || !state.justBecameReady || !window.matchMedia('(max-width: 479px)').matches) return;
    const t = setTimeout(dismissReadyNotice, 8000);
    return () => clearTimeout(t);
  }, [mounted, state.justBecameReady]);

  if (!mounted) return null;
  const showUpdate = state.updateReady && state.online && !laterFor;
  const showReady = state.justBecameReady && !showUpdate;

  return (
    <div className="ofl-toasts" role="region" aria-label="Notifications" aria-live="polite">
      {showUpdate && (
        <div className="toast ofl-toast-enter" data-update-prompt>
          <span className="ofl-toast-icon" aria-hidden>
            <RefreshCw size={15} />
          </span>
          <div className="ofl-toast-body">
            <span className="ofl-toast-title">Update available</span>
            <p>A new version of SE Academy is ready. Reloading keeps all your progress.</p>
            <div className="ofl-toast-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate}>
                Reload
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setLaterFor(true)}>
                Later
              </button>
            </div>
          </div>
        </div>
      )}
      {showReady && (
        <div className="toast ofl-toast-enter" data-ready-notice>
          <span className="ofl-toast-icon" aria-hidden>
            <CloudCheck size={15} />
          </span>
          <div className="ofl-toast-body">
            <span className="ofl-toast-title">Ready to work offline</span>
            <p>The application is saved on this device. Download stages to read their lessons without a connection.</p>
            <div className="ofl-toast-actions">
              <a className="btn btn-secondary btn-sm" href={href('/settings/#offline')} onClick={dismissReadyNotice}>
                Manage downloads
              </a>
            </div>
          </div>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Dismiss" onClick={dismissReadyNotice}>
            <X size={15} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
