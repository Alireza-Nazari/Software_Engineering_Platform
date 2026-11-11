/**
 * <OfflineManager/>: what is available offline, storage used, per-package status and
 * download / update / remove with progress (SPEC Part 12 "Content packages").
 * Rendered by the settings panel (src/panels/settings/50-offline-downloads.astro) and by
 * /offline/. Owner: offline.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleAlert,
  CloudCheck,
  Cpu,
  Download,
  HardDrive,
  Info,
  LoaderCircle,
  Package,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useOfflineState } from './lib/use-offline';
import { applyUpdate, checkForUpdate } from './lib/sw-client';
import { loadManifest, type OfflineManifest, type OfflinePackage } from './lib/manifest';
import {
  cachesAvailable,
  cancel,
  enqueue,
  formatBytes,
  getAllStatuses,
  getDownloads,
  getPackageStatus,
  getStorageInfo,
  removePackage,
  requestPersistence,
  type DownloadProgress,
  type PackageStatus,
  type StorageInfo,
} from './lib/packages';
import './offline.css';

type Load = { phase: 'loading' } | { phase: 'error'; message: string } | { phase: 'ready'; manifest: OfflineManifest };

function pct(done: number, total: number): number {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
}

export default function OfflineManager() {
  const { state, mounted, tick } = useOfflineState();
  const [load, setLoad] = useState<Load>({ phase: 'loading' });
  const [statuses, setStatuses] = useState<Map<string, PackageStatus>>(new Map());
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [checking, setChecking] = useState<'idle' | 'checking' | 'none'>('idle');
  const lastPhases = useRef(new Map<string, string>());

  const refreshStorage = useCallback(() => {
    void getStorageInfo().then(setStorage);
  }, []);

  const reload = useCallback(async () => {
    setLoad({ phase: 'loading' });
    try {
      const manifest = await loadManifest();
      setLoad({ phase: 'ready', manifest });
      if (cachesAvailable()) {
        const all = await getAllStatuses(manifest);
        setStatuses(all);
        // "Download everything" from the command palette lands here with ?offline=download-all.
        const params = new URLSearchParams(location.search);
        if (params.get('offline') === 'download-all' && navigator.onLine) {
          enqueue(manifest, manifest.packages.filter((p) => p.kind !== 'app' && all.get(p.key)?.state !== 'ready'));
          params.delete('offline');
          const q = params.toString();
          history.replaceState(history.state, '', `${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
        }
      }
      refreshStorage();
    } catch (e) {
      setLoad({ phase: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  }, [refreshStorage]);

  useEffect(() => {
    if (mounted) void reload();
  }, [mounted, reload]);

  // Recompute a package's status when its download finishes, fails or is cancelled; refresh
  // all statuses when the worker finishes installing the app.
  const downloads = mounted ? getDownloads() : new Map<string, DownloadProgress>();
  useEffect(() => {
    if (load.phase !== 'ready') return;
    for (const [key, d] of getDownloads()) {
      const prev = lastPhases.current.get(key);
      if (prev !== d.phase) {
        lastPhases.current.set(key, d.phase);
        if (d.phase === 'done' || d.phase === 'error' || d.phase === 'cancelled') {
          const pkg = load.manifest.packages.find((p) => p.key === key);
          if (pkg) {
            void getPackageStatus(pkg, load.manifest).then((s) => setStatuses((m) => new Map(m).set(key, s)));
            refreshStorage();
          }
        }
      }
    }
  }, [tick, load, refreshStorage]);

  const refreshOne = useCallback(
    (key: string) => {
      if (load.phase !== 'ready') return;
      const pkg = load.manifest.packages.find((p) => p.key === key);
      if (!pkg) return;
      void getPackageStatus(pkg, load.manifest).then((s) => setStatuses((m) => new Map(m).set(key, s)));
      refreshStorage();
    },
    [load, refreshStorage],
  );

  const workerReady = state.status === 'ready';
  useEffect(() => {
    if (workerReady && load.phase === 'ready' && cachesAvailable()) void getAllStatuses(load.manifest).then(setStatuses);
  }, [workerReady, load]);

  const groups = useMemo(() => {
    if (load.phase !== 'ready') return null;
    const p = load.manifest.packages;
    return {
      app: p.filter((x) => x.kind === 'app'),
      runtimes: p.filter((x) => x.kind === 'runtime'),
      stages: p.filter((x) => x.kind === 'stage'),
    };
  }, [load]);

  if (!mounted || load.phase === 'loading') {
    return (
      <div className="ofl-manager" aria-busy="true" data-offline-manager data-state="loading">
        <Header />
        <div className="ofl-stats">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card ofl-stat">
              <span className="skeleton ofl-sk ofl-sk-label" />
              <span className="skeleton ofl-sk ofl-sk-value" />
            </div>
          ))}
        </div>
        <div className="ofl-list" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="ofl-row">
              <span className="skeleton ofl-row-icon" />
              <span className="skeleton ofl-sk ofl-sk-line" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading offline downloads…</span>
      </div>
    );
  }

  if (load.phase === 'error') {
    return (
      <div className="ofl-manager" data-offline-manager data-state="error">
        <Header />
        <div className="ofl-notice" data-tone="warning" role="alert">
          <CircleAlert size={16} aria-hidden />
          <div>
            <strong>Offline downloads are not available right now.</strong>{' '}
            {state.status === 'dev'
              ? 'The offline manifest is generated by the production build. Run npm run build, then npm run preview.'
              : load.message}
            <div className="ofl-actions ofl-notice-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void reload()}>
                <RotateCw size={14} aria-hidden /> Try again
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const manifest = load.manifest;
  const all = manifest.packages;
  const downloadable = all.filter((p) => p.kind !== 'app');
  const savedBytes = all.reduce((a, p) => a + (statuses.get(p.key)?.currentBytes ?? 0), 0);
  const needed = downloadable.filter((p) => statuses.get(p.key)?.state !== 'ready');
  const neededBytes = needed.reduce((a, p) => a + (statuses.get(p.key)?.missingBytes ?? p.bytes), 0);
  const staleCount = downloadable.filter((p) => statuses.get(p.key)?.state === 'stale').length;
  const busy = [...downloads.values()].some((d) => d.phase === 'queued' || d.phase === 'downloading');
  const canDownload = cachesAvailable() && state.online && (state.status === 'ready' || state.status === 'installing' || state.status === 'registering');
  const stagesReady = groups!.stages.filter((p) => statuses.get(p.key)?.state === 'ready').length;

  const onCheck = async () => {
    setChecking('checking');
    const found = await checkForUpdate();
    await reload();
    setChecking(found ? 'idle' : 'none');
  };

  return (
    <div className="ofl-manager" data-offline-manager data-state="ready" data-version={manifest.version}>
      <Header>
        <div className="ofl-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canDownload || needed.length === 0 || busy}
            onClick={() => enqueue(manifest, needed)}
            data-download-all
          >
            <Download size={15} aria-hidden />
            {needed.length === 0 ? 'Everything is downloaded' : `Download everything · ${formatBytes(neededBytes)}`}
          </button>
          <button type="button" className="btn btn-secondary" disabled={!state.online || checking === 'checking' || state.status !== 'ready'} onClick={() => void onCheck()}>
            <RefreshCw size={15} aria-hidden className={checking === 'checking' ? 'ofl-spin' : undefined} />
            Check for updates
          </button>
        </div>
      </Header>

      <Notices state={state} canUseCaches={cachesAvailable()} checking={checking} staleCount={staleCount} onUpdateAll={() => enqueue(manifest, downloadable.filter((p) => statuses.get(p.key)?.state === 'stale'))} />

      <div className="ofl-stats">
        <div className="card ofl-stat">
          <span className="ofl-stat-label">Saved on this device</span>
          <span className="ofl-stat-value">{formatBytes(savedBytes)}</span>
          <span className="ofl-stat-hint">of {formatBytes(manifest.totalBytes)} for the whole academy</span>
        </div>
        <div className="card ofl-stat">
          <span className="ofl-stat-label">Stages available offline</span>
          <span className="ofl-stat-value">
            {stagesReady} <span className="ofl-row-meta">of {groups!.stages.length}</span>
          </span>
          <span className="ofl-stat-hint">Pages you open online are kept too</span>
        </div>
        <div className="card ofl-stat">
          <span className="ofl-stat-label">Browser storage used</span>
          <span className="ofl-stat-value">
            {storage?.usage != null ? formatBytes(storage.usage) : '—'}
            {storage?.persisted && (
              <span className="badge badge-success" title="The browser will not evict this data under storage pressure">
                <ShieldCheck size={12} aria-hidden /> Protected
              </span>
            )}
          </span>
          <span className="ofl-stat-hint">
            {storage?.quota != null ? `${formatBytes(storage.quota)} available to this site` : 'Not reported by this browser'}
            {storage && storage.persisted === false && (
              <>
                {' · '}
                <button
                  type="button"
                  className="link"
                  onClick={() => void requestPersistence().then(() => refreshStorage())}
                >
                  Keep when space is low
                </button>
              </>
            )}
          </span>
        </div>
      </div>

      <Group title="Application" pkgs={groups!.app} statuses={statuses} downloads={downloads} manifest={manifest} canDownload={canDownload} state={state} onChanged={refreshOne} />
      <Group title="Code runtimes" pkgs={groups!.runtimes} statuses={statuses} downloads={downloads} manifest={manifest} canDownload={canDownload} state={state} onChanged={refreshOne} />
      <Group title="Stages" pkgs={groups!.stages} statuses={statuses} downloads={downloads} manifest={manifest} canDownload={canDownload} state={state} onChanged={refreshOne} />

      <p className="ofl-row-meta">
        Content version <code className="code-chip">{manifest.version}</code> · built {new Date(manifest.generated).toLocaleDateString()}. Updates download only the files that changed.
      </p>
    </div>
  );
}

function Header({ children }: { children?: React.ReactNode }) {
  return (
    <div className="ofl-manager-head">
      <div>
        <h2>Offline downloads</h2>
        <p>
          The application installs on your first visit. Download stages to read their lessons, run their code and take their
          quizzes with no connection. Everything stays on this device.
        </p>
      </div>
      {children}
    </div>
  );
}

function Notices({
  state,
  canUseCaches,
  checking,
  staleCount,
  onUpdateAll,
}: {
  state: ReturnType<typeof useOfflineState>['state'];
  canUseCaches: boolean;
  checking: 'idle' | 'checking' | 'none';
  staleCount: number;
  onUpdateAll: () => void;
}) {
  if (!canUseCaches || state.status === 'unsupported') {
    return (
      <div className="ofl-notice" data-tone="warning" role="note">
        <CircleAlert size={16} aria-hidden />
        <span>This browser does not allow offline storage at this address. Open the academy from http://localhost or an https address to download content.</span>
      </div>
    );
  }
  if (state.status === 'dev') {
    return (
      <div className="ofl-notice" role="note">
        <Info size={16} aria-hidden />
        <span>You are on the development server, which has no service worker. Downloads are stored, but pages are only served from them in the production build.</span>
      </div>
    );
  }
  if (!state.online) {
    return (
      <div className="ofl-notice" data-tone="warning" role="note">
        <CircleAlert size={16} aria-hidden />
        <span>You are offline. Downloads resume where they stopped once you reconnect.</span>
      </div>
    );
  }
  if (state.updateReady) {
    return (
      <div className="ofl-notice" role="note">
        <RefreshCw size={16} aria-hidden />
        <span>
          A new version is ready.{' '}
          <button type="button" className="link" onClick={applyUpdate}>
            Reload to update
          </button>
        </span>
      </div>
    );
  }
  if (staleCount > 0) {
    return (
      <div className="ofl-notice" role="note">
        <RefreshCw size={16} aria-hidden />
        <span>
          {staleCount === 1 ? 'One download has' : `${staleCount} downloads have`} changed content.{' '}
          <button type="button" className="link" onClick={onUpdateAll}>
            Update now
          </button>
        </span>
      </div>
    );
  }
  if (checking === 'none') {
    return (
      <div className="ofl-notice" role="status">
        <CloudCheck size={16} aria-hidden />
        <span>You have the latest version.</span>
      </div>
    );
  }
  return null;
}

interface GroupProps {
  title: string;
  pkgs: OfflinePackage[];
  statuses: Map<string, PackageStatus>;
  downloads: ReadonlyMap<string, DownloadProgress>;
  manifest: OfflineManifest;
  canDownload: boolean;
  state: ReturnType<typeof useOfflineState>['state'];
  onChanged: (key: string) => void;
}

function Group({ title, pkgs, ...rest }: GroupProps) {
  if (pkgs.length === 0) return null;
  const id = `ofl-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className="ofl-group" aria-labelledby={id}>
      <h3 className="ofl-group-title" id={id}>
        {title}
      </h3>
      <ul className="ofl-list">
        {pkgs.map((p) => (
          <Row key={p.key} pkg={p} {...rest} />
        ))}
      </ul>
    </section>
  );
}

function Row({ pkg, statuses, downloads, manifest, canDownload, state, onChanged }: Omit<GroupProps, 'title' | 'pkgs'> & { pkg: OfflinePackage }) {
  const status = statuses.get(pkg.key);
  const d = downloads.get(pkg.key);
  const active = d && (d.phase === 'queued' || d.phase === 'downloading');
  const [confirmRemove, setConfirmRemove] = useState(false);
  useEffect(() => {
    if (!confirmRemove) return;
    const t = setTimeout(() => setConfirmRemove(false), 4000);
    return () => clearTimeout(t);
  }, [confirmRemove]);

  const titleId = `ofl-pkg-${pkg.key.replace(/[^a-z0-9]/gi, '-')}`;
  const Icon = pkg.kind === 'app' ? Package : pkg.kind === 'runtime' ? Cpu : HardDrive;

  let badge: React.ReactNode;
  if (active) {
    badge = (
      <span className="badge badge-info">
        <LoaderCircle size={12} aria-hidden className="ofl-spin" />
        {d.phase === 'queued' ? 'Queued' : `Downloading ${pct(d.doneBytes, d.totalBytes)}%`}
      </span>
    );
  } else if (pkg.kind === 'app' && state.status === 'installing') {
    badge = <span className="badge badge-info">Installing</span>;
  } else if (!status || status.state === 'none') {
    badge = <span className="badge badge-outline">Not downloaded</span>;
  } else if (status.state === 'ready') {
    badge = (
      <span className="badge badge-success">
        <CloudCheck size={12} aria-hidden /> Available offline
      </span>
    );
  } else if (status.state === 'stale') {
    badge = <span className="badge badge-info">Update available</span>;
  } else {
    badge = <span className="badge">Partly saved · {pct(status.currentBytes, pkg.bytes)}%</span>;
  }

  const sizeText =
    status && status.state !== 'none' && status.state !== 'ready'
      ? `${formatBytes(pkg.bytes)} · ${formatBytes(status.missingBytes)} to download`
      : formatBytes(pkg.bytes);
  const meta = [sizeText, pkg.kind === 'stage' ? `${pkg.pages} pages` : `${pkg.files.length} files`].join(' · ');

  const actionLabel = status?.state === 'stale' ? 'Update' : status?.state === 'partial' ? 'Resume' : 'Download';

  return (
    <li className="ofl-row" data-stage={pkg.stage} data-package={pkg.key} data-package-state={active ? 'downloading' : (status?.state ?? 'none')} aria-labelledby={titleId}>
      {pkg.kind === 'stage' ? (
        <span className="stage-tile" aria-hidden>
          {pkg.stage}
        </span>
      ) : (
        <span className="ofl-row-icon" aria-hidden>
          <Icon size={15} />
        </span>
      )}
      <div className="ofl-row-main">
        <div className="ofl-row-title">
          <span id={titleId}>{pkg.title}</span>
          {badge}
        </div>
        <span className="ofl-row-meta">{meta}</span>
        <span className="ofl-row-desc">{pkg.description}</span>
      </div>
      <div className="ofl-row-actions">
        {pkg.kind === 'app' ? (
          state.updateReady ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={applyUpdate}>
              <RefreshCw size={14} aria-hidden /> Reload to update
            </button>
          ) : null
        ) : active ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => cancel(pkg.key)} aria-describedby={titleId}>
            <X size={14} aria-hidden /> Cancel
          </button>
        ) : (
          <>
            {status?.state !== 'ready' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canDownload}
                onClick={() => enqueue(manifest, [pkg])}
                aria-label={`${actionLabel} ${pkg.title}`}
              >
                <Download size={14} aria-hidden /> {actionLabel}
              </button>
            )}
            {status && status.state !== 'none' && (
              <button
                type="button"
                className={confirmRemove ? 'btn btn-danger btn-sm' : 'icon-btn icon-btn-sm'}
                aria-label={confirmRemove ? `Confirm removing ${pkg.title}` : `Remove ${pkg.title} from this device`}
                title={confirmRemove ? undefined : 'Remove from this device'}
                onClick={() => {
                  if (!confirmRemove) {
                    setConfirmRemove(true);
                    return;
                  }
                  setConfirmRemove(false);
                  void removePackage(pkg).finally(() => onChanged(pkg.key));
                }}
              >
                <Trash2 size={14} aria-hidden />
                {confirmRemove && 'Remove'}
              </button>
            )}
          </>
        )}
      </div>
      {active && d.phase === 'downloading' && (
        <div className="ofl-row-progress">
          <div
            className="progress"
            role="progressbar"
            aria-label={`Downloading ${pkg.title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct(d.doneBytes, d.totalBytes)}
          >
            <span style={{ '--value': `${pct(d.doneBytes, d.totalBytes)}%` } as React.CSSProperties} />
          </div>
          <span className="ofl-row-meta">
            {formatBytes(d.doneBytes)} of {formatBytes(d.totalBytes)} · {d.doneFiles} of {d.totalFiles} files
          </span>
        </div>
      )}
      {d?.phase === 'error' && !active && (
        <p className="ofl-row-error" role="alert">
          Download stopped: {d.error}. Files already saved are kept; try again to resume.
        </p>
      )}
    </li>
  );
}
