/**
 * Lab explorer: the Python execution visualizer with an editor and one example program per
 * SPEC 6.1 topic (binding, aliasing, calls, scope, recursion, generators, iterators, closures,
 * decorators, classes, exceptions). Embeddable: <Explorer id="python-visualizer" example="closure" />
 * or <Explorer id="python-visualizer" code={`…`} />.
 * Owner: pyviz.
 */
import type { ExplorerMeta, ExplorerProps } from '../../../contracts/explorer';
import Visualizer from '../../pyviz/Visualizer';
import { VIZ_EXAMPLES } from '../../../lib/pyviz/examples';

export const meta: ExplorerMeta = {
  id: 'python-visualizer',
  title: 'Python execution visualizer',
  summary: 'Write or pick a program and step through it: call stack, names, objects and references, line by line.',
  category: 'python',
  stage: 1,
  tags: ['execution', 'memory', 'references', 'call stack', 'generators', 'closures', 'exceptions'],
  height: 640,
  owner: 'pyviz',
};

interface Initial extends Record<string, unknown> {
  /** Program to start with (overrides `example`). */
  code: string;
  /** Example id from src/lib/pyviz/examples.ts. Default 'aliasing'. */
  example: string;
  /** Draw ints/strs as objects. */
  objects: boolean;
  title: string;
}

export default function PythonVisualizerExplorer({ initial, standalone }: ExplorerProps<Initial>) {
  const ex = VIZ_EXAMPLES.find((e) => e.id === initial.example) ?? VIZ_EXAMPLES.find((e) => e.id === 'aliasing')!;
  const code = typeof initial.code === 'string' && initial.code.trim() ? initial.code : ex.code;
  const objects = typeof initial.objects === 'boolean' ? initial.objects : initial.code ? false : !!ex.objects;
  return (
    <Visualizer
      code={code}
      title={typeof initial.title === 'string' ? initial.title : undefined}
      vizId="lab-python-visualizer"
      runtimeBase={`${import.meta.env.BASE_URL}runtimes/`}
      editable
      objects={objects}
      examples={VIZ_EXAMPLES}
      autoRun={!!standalone}
      framed={false}
    />
  );
}
