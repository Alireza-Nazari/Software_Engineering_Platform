import { lazy, Suspense, useEffect, useState } from 'react';
import PanelErrorBoundary from './PanelErrorBoundary';

const ReportPanel = lazy(() => import('./ReportPanel'));

const visuallyHidden = {
  position: 'absolute', width: 1, height: 1, margin: -1, padding: 0,
  overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
} as const;

function ReadyNotice({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export default function App() {
  const [showReport, setShowReport] = useState(false);
  const [visits, setVisits] = useState(0);
  const [announcement, setAnnouncement] = useState('');

  function toggleReport() {
    setShowReport(!showReport);
    setAnnouncement(showReport ? 'Report closed.' : 'Loading report...');
  }

  return (
    <main>
      <h1>Orders</h1>
      <p role="status" style={visuallyHidden}>{announcement}</p>
      <button onClick={() => setVisits(visits + 1)}>
        Shell clicks: {visits}
      </button>
      <button
        aria-expanded={showReport}
        aria-controls="report-region"
        onClick={toggleReport}
      >
        {showReport ? 'Hide report' : 'Show report'}
      </button>
      <section id="report-region" aria-label="Report">
        {showReport && (
          <PanelErrorBoundary onError={() => setAnnouncement('')}>
            <Suspense fallback={<p aria-hidden="true">Loading report...</p>}>
              <ReportPanel />
              <ReadyNotice onReady={() => setAnnouncement('Report loaded.')} />
            </Suspense>
          </PanelErrorBoundary>
        )}
      </section>
    </main>
  );
}
