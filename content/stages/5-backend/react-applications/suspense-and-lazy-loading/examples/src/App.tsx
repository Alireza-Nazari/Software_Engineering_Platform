import { lazy, Suspense, useState } from 'react';
import PanelErrorBoundary from './PanelErrorBoundary';

const ReportPanel = lazy(() => import('./ReportPanel'));

export default function App() {
  const [showReport, setShowReport] = useState(false);
  const [visits, setVisits] = useState(0);

  return (
    <main>
      <h1>Orders</h1>
      <button onClick={() => setVisits(visits + 1)}>
        Shell clicks: {visits}
      </button>
      <button
        aria-expanded={showReport}
        aria-controls="report-region"
        onClick={() => setShowReport(!showReport)}
      >
        {showReport ? 'Hide report' : 'Show report'}
      </button>
      <section id="report-region" aria-label="Report">
        {showReport && (
          <PanelErrorBoundary>
            <Suspense fallback={<p role="status">Loading report...</p>}>
              <ReportPanel />
            </Suspense>
          </PanelErrorBoundary>
        )}
      </section>
    </main>
  );
}
