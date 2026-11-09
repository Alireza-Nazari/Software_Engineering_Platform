/**
 * Online/offline indicator in the top bar.
 * OWNER: offline (replace in place; keep the default export, no props).
 * Foundation minimal version: invisible while online (screen readers get a polite status),
 * a calm "Offline" pill when the browser reports no connection. The offline team adds
 * cache readiness ("Available offline"), per-stage status and the update prompt.
 */
import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineIndicator() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <span role="status" aria-live="polite" className="inline-flex">
      {online ? (
        <span className="sr-only">Online</span>
      ) : (
        <span className="badge badge-warning" title="You are offline. Downloaded content keeps working.">
          <WifiOff size={13} strokeWidth={2} aria-hidden />
          Offline
        </span>
      )}
    </span>
  );
}
