/**
 * Service-worker registration and the shared offline state (connection, install progress,
 * update availability). One state object lives on `window` so every island (top-bar
 * indicator, update prompt, download manager) sees the same thing; changes fire
 * OFFLINE_EVENT on window. Registration runs once per page from BodyExtras.astro.
 * Owner: offline.
 */
import { href } from '../../../lib/paths';
import { OFFLINE_EVENT, READY_NOTICE_KEY, SW_FILE } from './constants';

export type WorkerStatus =
  /** No service worker support (old browser, private mode in some browsers, file://). */
  | 'unsupported'
  /** Dev server: the worker exists only in the production build. */
  | 'dev'
  | 'registering'
  /** First install: caching the application. */
  | 'installing'
  /** A worker controls this page: the application works offline. */
  | 'ready'
  | 'error';

export interface OfflineState {
  online: boolean;
  status: WorkerStatus;
  /** Bytes cached / total during the first install. */
  install: { done: number; total: number } | null;
  /** A new version is installed and waiting for a reload. */
  updateReady: boolean;
  /** Set once after the first successful install, for the "ready to work offline" notice. */
  justBecameReady: boolean;
  version: string | null;
  error: string | null;
}

declare global {
  interface Window {
    __seaOffline?: { state: OfflineState; registration: ServiceWorkerRegistration | null; started: boolean };
  }
}

const INITIAL: OfflineState = {
  online: true,
  status: 'registering',
  install: null,
  updateReady: false,
  justBecameReady: false,
  version: null,
  error: null,
};

function store() {
  window.__seaOffline ??= {
    state: { ...INITIAL, online: typeof navigator === 'undefined' ? true : navigator.onLine },
    registration: null,
    started: false,
  };
  return window.__seaOffline;
}

export function getOfflineState(): OfflineState {
  if (typeof window === 'undefined') return INITIAL;
  return store().state;
}

function setState(patch: Partial<OfflineState>): void {
  const s = store();
  s.state = { ...s.state, ...patch };
  window.dispatchEvent(new CustomEvent(OFFLINE_EVENT, { detail: { source: 'worker' } }));
}

/** Subscribe to every offline change (worker state and downloads). Returns the unsubscribe. */
export function subscribe(cb: () => void): () => void {
  window.addEventListener(OFFLINE_EVENT, cb);
  return () => window.removeEventListener(OFFLINE_EVENT, cb);
}

export function getRegistration(): ServiceWorkerRegistration | null {
  return typeof window === 'undefined' ? null : store().registration;
}

let reloading = false;

/** Activates the waiting worker; the page reloads once it takes control. */
export function applyUpdate(): void {
  const reg = getRegistration();
  const waiting = reg?.waiting;
  if (!waiting) {
    location.reload();
    return;
  }
  reloading = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

/** Asks the browser to look for a new sw.js now. Resolves to true when one was found. */
export async function checkForUpdate(): Promise<boolean> {
  const reg = getRegistration();
  if (!reg || !navigator.onLine) return false;
  try {
    await reg.update();
  } catch {
    return false;
  }
  return !!(reg.installing || reg.waiting);
}

export function dismissReadyNotice(): void {
  try {
    localStorage.setItem(READY_NOTICE_KEY, '1');
  } catch {
    /* private mode: shown again next time, harmless */
  }
  setState({ justBecameReady: false });
}

function readyNoticeShown(): boolean {
  try {
    return localStorage.getItem(READY_NOTICE_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * Registers the service worker (production build only) and wires the state. Safe to call
 * more than once per page.
 */
export function startOffline(): void {
  if (typeof window === 'undefined') return;
  const s = store();
  if (s.started) return;
  s.started = true;

  const onConnection = () => setState({ online: navigator.onLine });
  window.addEventListener('online', onConnection);
  window.addEventListener('offline', onConnection);
  onConnection();

  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    setState({ status: 'unsupported' });
    return;
  }
  if (!import.meta.env.PROD) {
    setState({ status: 'dev' });
    return;
  }
  void register();
}

async function register(): Promise<void> {
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;

  sw.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; done?: number; total?: number; version?: string } | null;
    if (data?.type === 'SEA_SW_INSTALL_PROGRESS' && !hadController) {
      setState({ status: 'installing', install: { done: data.done ?? 0, total: data.total ?? 0 } });
    }
    if (data?.type === 'SEA_SW_ACTIVATED') setState({ version: data.version ?? null });
  });

  sw.addEventListener('controllerchange', () => {
    if (reloading) {
      location.reload();
      return;
    }
    if (!hadController) {
      // First install finished and the worker claimed this page.
      setState({ status: 'ready', install: null, justBecameReady: !readyNoticeShown() });
    }
  });

  let reg: ServiceWorkerRegistration;
  try {
    reg = await sw.register(href(`/${SW_FILE}`), { scope: href('/') });
  } catch (e) {
    setState({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    return;
  }
  store().registration = reg;

  const trackInstalling = (worker: ServiceWorker | null) => {
    if (!worker) return;
    if (!hadController) setState({ status: 'installing' });
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && sw.controller) setState({ updateReady: true });
      if (worker.state === 'redundant' && !sw.controller) {
        setState({ status: 'error', install: null, error: 'Saving the academy for offline use did not finish. It retries on your next visit.' });
      }
    });
  };

  if (reg.waiting && sw.controller) setState({ updateReady: true });
  if (reg.installing) trackInstalling(reg.installing);
  reg.addEventListener('updatefound', () => trackInstalling(reg.installing));

  if (sw.controller) setState({ status: 'ready' });
  else if (!reg.installing && !reg.waiting && reg.active) {
    // Hard reload (Shift+Reload) bypasses the worker for this page only.
    setState({ status: 'ready' });
  }

  // Look for a new build when the learner comes back to the tab, at most once an hour.
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastCheck > 60 * 60 * 1000) {
      lastCheck = Date.now();
      void checkForUpdate();
    }
  });
}
