/**
 * Trace → step views: change highlighting, garbage, summaries, line markers. Owner: pyviz.
 */
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildSteps, frameLabel, objName } from '../../../src/lib/pyviz/model';
import type { RawTrace } from '../../../src/lib/pyviz/types';
import Visualizer from '../../../src/components/pyviz/Visualizer';
import TextView from '../../../src/components/pyviz/TextView';

const g = (locals: RawTrace['steps'][number]['stack'][number]['locals'], line = 1) => ({ id: 'f1', name: '<module>', line, locals });

// a = [1]; b = a; b.append(2); a = None
const trace: RawTrace = {
  stdout: '',
  error: null,
  truncated: false,
  limit: 600,
  steps: [
    { line: 1, ev: 'line', stack: [g([])], heap: {}, out: 0 },
    { line: 2, ev: 'line', stack: [g([['a', ['r', '1']]], 2)], heap: { '1': { k: 'seq', t: 'list', items: [['p', 'int', '1']], more: 0 } }, out: 0 },
    { line: 3, ev: 'line', stack: [g([['a', ['r', '1']], ['b', ['r', '1']]], 3)], heap: { '1': { k: 'seq', t: 'list', items: [['p', 'int', '1']], more: 0 } }, out: 0 },
    {
      line: 4,
      ev: 'line',
      stack: [g([['a', ['r', '1']], ['b', ['r', '1']]], 4)],
      heap: { '1': { k: 'seq', t: 'list', items: [['p', 'int', '1'], ['p', 'int', '2']], more: 0 } },
      out: 0,
    },
    { line: 4, ev: 'return', stack: [g([['a', ['p', 'NoneType', 'None']], ['b', ['p', 'NoneType', 'None']]], 4)], heap: {}, out: 0 },
  ],
};

describe('buildSteps', () => {
  const steps = buildSteps(trace);

  it('marks new names and new objects, nothing on the first step', () => {
    expect(steps[0].diagram.frames[0].names).toEqual([]);
    expect(steps[1].diagram.frames[0].names[0]).toMatchObject({ name: 'a', ref: '1', state: 'new' });
    expect(steps[1].diagram.objects[0]).toMatchObject({ id: '1', state: 'new', indexed: true });
    expect(steps[1].summary).toEqual(['New name a refers to list #1.', 'New object: list #1.', 'Next: line 2.']);
  });

  it('aliasing adds a name but no object', () => {
    expect(steps[2].diagram.objects).toHaveLength(1);
    expect(steps[2].diagram.objects[0].state).toBeUndefined();
    expect(steps[2].summary[0]).toBe('New name b refers to list #1.');
  });

  it('mutation highlights the object and only the new cell', () => {
    const o = steps[3].diagram.objects[0];
    expect(o.state).toBe('changed');
    expect(o.items).toEqual(['1', { label: '2', state: 'new' }]);
    expect(steps[3].summary).toContain('list #1 changed in place.');
  });

  it('an object nobody refers to is shown once, as garbage', () => {
    const last = steps[4];
    expect(last.diagram.objects).toEqual([expect.objectContaining({ id: '1', state: 'garbage' })]);
    expect(last.summary).toContain('list #1 has no references left.');
    expect(last.summary.at(-1)).toBe('The program finished.');
    expect(last.diagram.frames[0].names[0]).toMatchObject({ name: 'a', value: 'None', state: 'changed' });
  });

  it('tracks the line that just ran in the same frame', () => {
    expect(steps[0].prevLine).toBeNull();
    expect(steps[2].prevLine).toBe(2);
    expect(steps[4].prevLine).toBeNull(); // same line as the event itself
  });

  it('names frames and objects for people', () => {
    expect(frameLabel({ id: 'x', name: 'fact', line: 1, locals: [] })).toBe('fact()');
    expect(frameLabel({ id: 'x', name: 'gen', line: 1, locals: [], gen: true })).toBe('gen() generator');
    expect(frameLabel({ id: 'x', name: 'A', line: 1, locals: [], cls: true })).toBe('class A body');
    expect(objName('3', { k: 'inst', t: 'Point', attrs: [] })).toBe('Point instance #3');
    expect(objName('2', { k: 'func', t: 'function', name: 'outer.<locals>.inner', params: '()', cells: [] })).toBe('function inner #2');
  });
});

describe('server render', () => {
  it('Visualizer renders an idle state with a Visualize button and the program lines', () => {
    const html = renderToStaticMarkup(createElement(Visualizer, { code: 'x = 1\nprint(x)\n', title: 'Demo', vizId: 'v1', runtimeBase: '/runtimes/' }));
    expect(html).toContain('aria-label="Execution visualizer: Demo"');
    expect(html).toContain('Visualize');
    expect(html).toContain('<code>print(x)</code>');
    expect(html).not.toContain('style="color');
  });

  it('TextView spells out states in words', () => {
    const html = renderToStaticMarkup(createElement(TextView, { model: buildSteps(trace)[3].diagram }));
    expect(html).toContain('changed');
    expect(html).toContain('→ list #1');
  });
});
