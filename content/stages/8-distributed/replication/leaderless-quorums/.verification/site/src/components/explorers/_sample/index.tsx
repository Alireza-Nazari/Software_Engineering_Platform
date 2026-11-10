/**
 * Internal sample explorer: demonstrates the registry contract on /design (hidden from /lab
 * because the folder starts with "_"). Copy this folder to start a new explorer.
 * Owner: foundation.
 */
import { useState } from 'react';
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';

export const meta: ExplorerMeta = {
  id: '_sample',
  title: 'Sample: dynamic array growth',
  summary: 'Append items and watch capacity double when the array is full.',
  category: 'data-structures',
  stage: 2,
  height: 220,
  owner: 'foundation',
};

interface Initial extends Record<string, unknown> {
  capacity: number;
}

export default function SampleExplorer({ initial }: ExplorerProps<Initial>) {
  const [cap, setCap] = useState(Math.max(1, Number(initial.capacity ?? 4)));
  const [items, setItems] = useState<number[]>([]);
  const [log, setLog] = useState('Empty array.');

  const append = () => {
    const v = items.length + 1;
    if (items.length === cap) {
      setCap(cap * 2);
      setLog(`Full at ${cap}: allocate ${cap * 2} slots, copy ${cap} items, then append ${v}.`);
    } else setLog(`Append ${v} into free slot ${items.length}.`);
    setItems([...items, v]);
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={append}>
          Append
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setItems([]), setCap(Math.max(1, Number(initial.capacity ?? 4))), setLog('Empty array.'))}>
          Reset
        </button>
        <span className="code-chip">
          len {items.length} · capacity {cap}
        </span>
      </div>
      <ol className="flex flex-wrap gap-1" aria-label={`Array slots: ${items.length} used of ${cap}`}>
        {Array.from({ length: cap }, (_, i) => (
          <li key={i} className="grid h-9 w-9 place-items-center rounded-sm border border-border bg-surface font-mono text-sm data-[used=true]:border-accent data-[used=true]:bg-accent-soft" data-used={i < items.length}>
            {items[i] ?? ''}
          </li>
        ))}
      </ol>
      <p className="text-ui text-fg-muted" aria-live="polite">
        {log}
      </p>
    </div>
  );
}
