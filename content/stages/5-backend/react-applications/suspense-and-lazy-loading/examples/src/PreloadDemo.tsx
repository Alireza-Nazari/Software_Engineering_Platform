import { lazy, Suspense, useState } from 'react';
import { once } from './once';

const load = once(() => import('./ReportPanel'));
const ReportPanel = lazy(load);

export default function PreloadDemo() {
  const [showReport, setShowReport] = useState(false);
  return (
    <main>
      <h1>Orders</h1>
      <button onPointerEnter={load} onClick={() => setShowReport(true)}>
        Show report
      </button>
      {showReport && (
        <Suspense fallback={<p>Loading report...</p>}>
          <ReportPanel />
        </Suspense>
      )}
    </main>
  );
}
