/**
 * React binding for the shared offline state. Renders the server-safe initial state until
 * mounted (no hydration mismatch), then re-renders on every OFFLINE_EVENT. Owner: offline.
 */
import { useEffect, useState } from 'react';
import { getOfflineState, subscribe, type OfflineState } from './sw-client';

const SSR_STATE: OfflineState = {
  online: true,
  status: 'registering',
  install: null,
  updateReady: false,
  justBecameReady: false,
  version: null,
  error: null,
};

export function useOfflineState(): { state: OfflineState; mounted: boolean; tick: number } {
  const [mounted, setMounted] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setMounted(true);
    return subscribe(() => setTick((t) => t + 1));
  }, []);
  return { state: mounted ? getOfflineState() : SSR_STATE, mounted, tick };
}
