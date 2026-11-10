/**
 * Python execution visualizer island (SPEC 6.1) used by <PyViz code={`…`} title="…" /> in lessons.
 * Contract: PyVizIslandProps (src/contracts/islands.ts) — unchanged. The implementation lives in
 * Visualizer.tsx (shared with the python-visualizer lab explorer).
 * Owner: pyviz.
 */
import type { PyVizIslandProps } from '../../contracts/islands';
import Visualizer from './Visualizer';

export default function PyViz({ code, title, vizId, runtimeBase }: PyVizIslandProps) {
  return <Visualizer code={code} title={title} vizId={vizId} runtimeBase={runtimeBase} />;
}
