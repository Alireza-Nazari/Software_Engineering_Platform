import { lazy, Suspense, useState } from 'react';
import PanelErrorBoundary from './PanelErrorBoundary';

function makeReport() {
  return lazy(() => import('./ReportPanel'));
}

export default function RecoverableApp() {
  const [showReport, setShowReport] = useState(false);
  const [Report, setReport] = useState(makeReport);
  const [attempt, setAttempt] = useState(0);

  function retry() {
    setReport(makeReport);
    setAttempt(attempt + 1);
  }

  return (
    <main>
      <h1>Orders</h1>
      <button onClick={() => setShowReport(!showReport)}>
        {showReport ? 'Hide report' : 'Show report'}
      </button>
      <section aria-label="Report">
        {showReport && (
          <PanelErrorBoundary key={attempt} onRetry={retry}>
            <Suspense fallback={<p>Loading report...</p>}>
              <Report />
            </Suspense>
          </PanelErrorBoundary>
        )}
      </section>
    </main>
  );
}
