import { lazy, startTransition, Suspense, useState } from 'react';

const MonthlyReport = lazy(() => import('./ReportPanel'));
const QuarterlyReport = lazy(() => import('./QuarterlyPanel'));

type Kind = 'monthly' | 'quarterly';

export default function ReportSwitcher() {
  const [kind, setKind] = useState<Kind>('monthly');
  const Report = kind === 'monthly' ? MonthlyReport : QuarterlyReport;

  function choose(next: Kind) {
    startTransition(() => setKind(next));
  }

  return (
    <main>
      <h1>Orders</h1>
      <button onClick={() => choose('monthly')}>Monthly</button>
      <button onClick={() => choose('quarterly')}>Quarterly</button>
      <Suspense fallback={<p>Loading report...</p>}>
        <Report />
      </Suspense>
    </main>
  );
}
