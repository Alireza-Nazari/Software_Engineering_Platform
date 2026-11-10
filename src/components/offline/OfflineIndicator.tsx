/**
 * Online/offline indicator in the top bar (no props; default export is the contract).
 * A quiet icon while everything is fine; a labelled pill when offline, while the app is
 * being saved for offline use, or when an update is waiting. Opens a small popover with the
 * details, the update action and a link to the download manager.
 * Owner: offline.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CloudCheck, CloudOff, Cloud, LoaderCircle, RefreshCw, WifiOff, TriangleAlert } from 'lucide-react';
import { href } from '../../lib/paths';
import { useOfflineState } from './lib/use-offline';
import { applyUpdate, type OfflineState } from './lib/sw-client';
import { formatBytes } from './lib/packages';
import './offline.css';

type Tone = 'warning' | 'info' | undefined;

interface View {
  tone: Tone;
  label: string;
  Icon: typeof Cloud;
  spin?: boolean;
  title: string;
  body: string;
}

function view(s: OfflineState): View {
  if (!s.online) {
    return {
      tone: 'warning',
      label: 'Offline',
      Icon: WifiOff,
      title: 'You are offline',
      body:
        s.status === 'ready'
          ? 'The academy keeps working. Lessons from stages you downloaded and pages you opened before are available; your progress is saved on this device.'
          : 'This device has not saved the academy yet, so only this page is available until you reconnect.',
    };
  }
  if (s.updateReady) {
    return {
      tone: 'info',
      label: 'Update',
      Icon: RefreshCw,
      title: 'Update available',
      body: 'A new version of SE Academy is ready. Reloading takes a second and keeps all your progress.',
    };
  }
  switch (s.status) {
    case 'installing': {
      const pct = s.install && s.install.total > 0 ? Math.round((s.install.done / s.install.total) * 100) : null;
      return {
        tone: undefined,
        label: pct === null ? 'Saving' : `Saving ${pct}%`,
        Icon: LoaderCircle,
        spin: true,
        title: 'Saving for offline use',
        body: s.install
          ? `Caching the application on this device: ${formatBytes(s.install.done)} of ${formatBytes(s.install.total)}.`
          : 'Caching the application on this device.',
      };
    }
    case 'ready':
      return {
        tone: undefined,
        label: 'Available offline',
        Icon: CloudCheck,
        title: 'Available offline',
        body: 'The application is saved on this device. Download stages to read their lessons without a connection.',
      };
    case 'error':
      return {
        tone: undefined,
        label: 'Not saved offline',
        Icon: TriangleAlert,
        title: 'Not saved for offline use',
        body: s.error ?? 'Saving the academy for offline use failed. It retries on your next visit.',
      };
    case 'dev':
      return {
        tone: undefined,
        label: 'Online',
        Icon: Cloud,
        title: 'Online',
        body: 'Offline support runs in the production build (npm run build, then npm run preview). The dev server does not register a service worker.',
      };
    case 'unsupported':
      return {
        tone: undefined,
        label: 'Online',
        Icon: CloudOff,
        title: 'Online only',
        body: 'This browser or address does not allow offline storage. Open the academy from http://localhost or an https address to install it.',
      };
    default:
      return { tone: undefined, label: 'Online', Icon: Cloud, title: 'Online', body: 'Checking offline support…' };
  }
}

export default function OfflineIndicator() {
  const { state, mounted } = useOfflineState();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popId = useId();
  const v = view(state);

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) btnRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(true);
    };
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, close]);

  const Icon = v.Icon;
  return (
    <span className="ofl-indicator" ref={rootRef} data-offline-indicator data-status={state.status} data-online={state.online ? 'true' : 'false'}>
      <button
        ref={btnRef}
        type="button"
        className="ofl-trigger"
        data-tone={v.tone}
        aria-expanded={open}
        aria-controls={popId}
        aria-label={`${v.title}. Offline status`}
        title={v.title}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon size={16} strokeWidth={2} aria-hidden className={v.spin ? 'ofl-spin' : undefined} />
        <span className="ofl-trigger-label">{v.label}</span>
      </button>
      {/* Polite announcement of connection changes for screen readers. */}
      <span className="sr-only" role="status" aria-live="polite">
        {mounted ? (state.online ? (state.updateReady ? 'Update available' : '') : 'You are offline') : ''}
      </span>
      {open && (
        <div className="ofl-popover" id={popId} role="dialog" aria-label="Offline status">
          <div className="ofl-popover-head">
            <span className="status-dot" data-status={state.online ? 'online' : 'offline'} aria-hidden />
            {v.title}
          </div>
          <p>{v.body}</p>
          <div className="ofl-popover-foot">
            {state.updateReady && state.online && (
              <button type="button" className="btn btn-primary btn-sm" onClick={applyUpdate}>
                <RefreshCw size={14} aria-hidden />
                Reload to update
              </button>
            )}
            <a className="btn btn-secondary btn-sm" href={href('/settings/#offline')} onClick={() => setOpen(false)}>
              Manage downloads
            </a>
          </div>
        </div>
      )}
    </span>
  );
}
