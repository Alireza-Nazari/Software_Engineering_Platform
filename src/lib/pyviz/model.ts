/**
 * Raw trace (tracer.py JSON) → step views: diagram model with change highlighting, plain-language
 * summary per step, output so far. Pure and deterministic; unit-tested. Owner: pyviz.
 */
import type {
  DiagramFrame,
  DiagramItem,
  DiagramModel,
  DiagramName,
  DiagramObject,
  DiagramRow,
  MemoryState,
  RawFrame,
  RawObj,
  RawStep,
  RawTrace,
  RawVal,
  StepView,
} from './types';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Display text of an inline value. */
export function valText(v: RawVal): string {
  return v[0] === 'p' ? v[2] : `#${v[1]}`;
}

/** "list #3", "Point instance #5", "function fact #2". */
export function objName(id: string, o: RawObj | undefined): string {
  if (!o) return `object #${id}`;
  switch (o.k) {
    case 'inst':
      return `${o.t} instance #${id}`;
    case 'class':
      return `class ${o.name} #${id}`;
    case 'func':
      return `function ${o.name.split('.').pop()} #${id}`;
    case 'gen':
      return `generator ${o.name} #${id}`;
    default:
      return `${o.t} #${id}`;
  }
}

/** Short description of what a value is, for sentences: "list #3" or "5". */
function valPhrase(v: RawVal, heap: Record<string, RawObj>): string {
  if (v[0] === 'p') return v[2];
  return objName(v[1], heap[v[1]]);
}

export function frameLabel(f: RawFrame): string {
  if (f.name === '<module>') return 'Global frame';
  if (f.cls) return `class ${f.name} body`;
  if (f.gen) return `${f.name}() generator`;
  return `${f.name}()`;
}

/** Spoken/short name of a frame ("module", "fact"). */
export function frameWhere(f: RawFrame | undefined): string {
  if (!f) return 'module';
  if (f.name === '<module>') return 'module';
  if (f.cls) return `class ${f.name} body`;
  return f.name;
}

function item(v: RawVal, state?: MemoryState): DiagramItem {
  if (v[0] === 'r') return state ? { ref: v[1], state } : { ref: v[1] };
  return state ? { label: v[2], state } : v[2];
}

function stateOf(now: RawVal | undefined, before: RawVal | undefined, objChanged: boolean): MemoryState | undefined {
  if (!objChanged || now === undefined) return undefined;
  if (before === undefined) return 'new';
  return same(now, before) ? undefined : 'changed';
}

/** Converts one raw object to a diagram object; `prev` (same id, previous step) drives highlights. */
export function toDiagramObject(id: string, o: RawObj, prev: RawObj | undefined, isNew: boolean): DiagramObject {
  const changed = !isNew && prev !== undefined && !same(o, prev);
  const state: MemoryState | undefined = isNew ? 'new' : changed ? 'changed' : undefined;
  const pick = <T,>(arr: T[] | undefined, i: number) => (arr ? arr[i] : undefined);
  const base = { id, note: `#${id}`, ...(state ? { state } : {}) };

  switch (o.k) {
    case 'seq':
    case 'set': {
      const before = prev && prev.k === o.k ? prev.items : undefined;
      return {
        ...base,
        type: o.t,
        indexed: o.k === 'seq',
        items: o.items.map((v, i) => item(v, stateOf(v, pick(before, i), changed))),
        ...(o.more ? { more: o.more } : {}),
      };
    }
    case 'dict': {
      const before = prev && prev.k === 'dict' ? new Map(prev.entries.map(([k, v]) => [JSON.stringify(k), v])) : undefined;
      return {
        ...base,
        type: o.t,
        rows: o.entries.map(([k, v]) => {
          const st = stateOf(v, before?.get(JSON.stringify(k)), changed);
          return { key: item(k), val: item(v, st), ...(st ? { state: st } : {}) };
        }),
        ...(o.more ? { more: o.more } : {}),
      };
    }
    case 'inst':
    case 'class':
    case 'gen': {
      const before = prev && 'attrs' in prev && prev.attrs ? new Map(prev.attrs) : undefined;
      const rows: DiagramRow[] = o.attrs.map(([k, v]) => {
        const st = stateOf(v, before?.get(k), changed);
        return { key: k, keyIsName: true, val: item(v, st), ...(st ? { state: st } : {}) };
      });
      if (o.k === 'inst') return { ...base, type: `${o.t} instance`, rows };
      if (o.k === 'class') {
        const note = o.bases.length ? `#${id} · bases ${o.bases.join(', ')}` : `#${id}`;
        return { ...base, note, type: `class ${o.name}`, rows };
      }
      const where = o.state === 'suspended' && o.line ? `suspended at line ${o.line}` : o.state;
      return { ...base, type: `generator ${o.name}`, note: `#${id} · ${where}`, rows };
    }
    case 'func': {
      const short = o.name.split('.').pop() ?? o.name;
      const obj: DiagramObject = { ...base, type: 'function', value: `${short}${o.params}` };
      if (o.cells.length) {
        const before = prev && prev.k === 'func' ? new Map(prev.cells) : undefined;
        obj.note = `#${id} · closure`;
        obj.rows = o.cells.map(([k, v]) => {
          const st = stateOf(v, before?.get(k), changed);
          return { key: k, keyIsName: true, val: item(v, st), ...(st ? { state: st } : {}) };
        });
      }
      return obj;
    }
    case 'iter': {
      const rows: DiagramRow[] = [
        { key: 'over', keyIsName: true, val: item(o.target) },
        { key: 'next', keyIsName: true, val: o.exhausted ? 'exhausted' : o.index === null ? '?' : `index ${o.index}`, ...(changed ? { state: 'changed' as const } : {}) },
      ];
      return { ...base, type: o.t, rows };
    }
    default:
      return { ...base, type: o.t, value: o.value };
  }
}

/** Every ref inside a raw object, in drawing order. */
export function childRefs(o: RawObj): string[] {
  const vals: RawVal[] = [];
  switch (o.k) {
    case 'seq':
    case 'set':
      vals.push(...o.items);
      break;
    case 'dict':
      for (const [k, v] of o.entries) vals.push(k, v);
      break;
    case 'inst':
    case 'class':
    case 'gen':
      for (const [, v] of o.attrs) vals.push(v);
      break;
    case 'func':
      for (const [, v] of o.cells) vals.push(v);
      break;
    case 'iter':
      vals.push(o.target);
      break;
  }
  return vals.filter((v): v is ['r', string] => v[0] === 'r').map((v) => v[1]);
}

/** Heap ids in depth-first order from the frames' names (outermost frame first). */
export function heapOrder(stack: RawFrame[], heap: Record<string, RawObj>): string[] {
  const seen = new Set<string>();
  const order: string[] = [];
  const visit = (id: string) => {
    if (seen.has(id) || !heap[id]) return;
    seen.add(id);
    order.push(id);
    for (const c of childRefs(heap[id])) visit(c);
  };
  for (const f of stack) {
    for (const l of f.locals) if (l[1][0] === 'r') visit(l[1][1]);
    for (const v of [f.ret, f.yield]) if (v && v[0] === 'r') visit(v[1]);
  }
  for (const id of Object.keys(heap)) visit(id);
  return order;
}

function frameNames(f: RawFrame, prevFrame: RawFrame | undefined): DiagramName[] {
  const before = prevFrame ? new Map(prevFrame.locals.map((l) => [l[0], l[1]])) : undefined;
  const names: DiagramName[] = f.locals.map((l) => {
    const [name, v] = l;
    const was = before?.get(name);
    const state: MemoryState | undefined = was === undefined ? 'new' : same(was, v) ? undefined : 'changed';
    const n: DiagramName = v[0] === 'r' ? { name, ref: v[1] } : { name, value: v[2] };
    if (state) n.state = state;
    if (l[2] === 'free') n.kind = 'free';
    return n;
  });
  if (f.ret) names.push({ name: 'Return value', kind: 'return', state: 'new', ...(f.ret[0] === 'r' ? { ref: f.ret[1] } : { value: f.ret[2] }) });
  if (f.yield) names.push({ name: 'Yielded value', kind: 'yield', state: 'new', ...(f.yield[0] === 'r' ? { ref: f.yield[1] } : { value: f.yield[2] }) });
  return names;
}

export function buildDiagram(step: RawStep, prev: RawStep | undefined): DiagramModel {
  const prevFrames = new Map(prev?.stack.map((f) => [f.id, f]) ?? []);
  const frames: DiagramFrame[] = step.stack.map((f, i) => ({
    id: f.id,
    label: frameLabel(f),
    // On the very first step nothing is "new": there was nothing before.
    names: prev ? frameNames(f, prevFrames.get(f.id)) : frameNames(f, f),
    active: i === step.stack.length - 1,
  }));
  const objects: DiagramObject[] = heapOrder(step.stack, step.heap).map((id) =>
    toDiagramObject(id, step.heap[id], prev?.heap[id], prev !== undefined && prev.heap[id] === undefined),
  );
  // Objects that were drawn one step ago and are no longer reachable: show them once, dashed.
  if (prev) {
    for (const id of heapOrder(prev.stack, prev.heap)) {
      if (step.heap[id]) continue;
      const o = toDiagramObject(id, prev.heap[id], undefined, false);
      objects.push({ ...stripStates(o), state: 'garbage' });
    }
  }
  return { frames, objects };
}

function stripStates(o: DiagramObject): DiagramObject {
  const clean = (it: DiagramItem): DiagramItem => (typeof it === 'string' ? it : it.ref ? { ref: it.ref } : (it.label ?? ''));
  const { state: _s, ...rest } = o;
  return {
    ...rest,
    ...(o.items ? { items: o.items.map(clean) } : {}),
    ...(o.rows ? { rows: o.rows.map(({ state: _r, ...r }) => ({ ...r, key: clean(r.key), val: clean(r.val) })) } : {}),
  };
}

/** Plain-language sentences for one step (caption, text mode, screen readers). */
export function summarize(step: RawStep, prev: RawStep | undefined): string[] {
  const out: string[] = [];
  const top = step.stack[step.stack.length - 1];
  const where = frameWhere(top);
  const heap = step.heap;

  // 1. What changed since the previous step (the effect of the line that just ran).
  if (prev) {
    const prevFrames = new Map(prev.stack.map((f) => [f.id, f]));
    for (const f of step.stack) {
      const pf = prevFrames.get(f.id);
      if (!pf || step.ev === 'call') continue;
      const before = new Map(pf.locals.map((l) => [l[0], l[1]]));
      const scope = f.name === '<module>' ? '' : ` (in ${frameWhere(f)})`;
      for (const [name, v] of f.locals) {
        const was = before.get(name);
        if (was === undefined) out.push(`New name ${name}${scope} refers to ${valPhrase(v, heap)}.`);
        else if (!same(was, v)) out.push(`${name}${scope} now refers to ${valPhrase(v, heap)} (was ${valPhrase(was, prev.heap)}).`);
      }
      for (const [name] of pf.locals) if (!f.locals.some((l) => l[0] === name)) out.push(`Name ${name}${scope} was deleted.`);
    }
    for (const id of heapOrder(step.stack, heap)) {
      const before = prev.heap[id];
      if (before === undefined) {
        if (step.ev !== 'call') out.push(`New object: ${objName(id, heap[id])}.`);
      } else if (!same(before, heap[id])) out.push(`${objName(id, heap[id])} changed in place.`);
    }
    for (const id of heapOrder(prev.stack, prev.heap)) {
      if (!heap[id]) out.push(`${objName(id, prev.heap[id])} has no references left.`);
    }
  }

  // 2. The event of this step.
  switch (step.ev) {
    case 'call': {
      const args = top.locals.map(([n, v]) => `${n}=${valText(v)}`).join(', ');
      out.unshift(top.cls ? `Run the body of class ${top.name}: a new frame for its names.` : `Call ${top.name}(${args}): a new frame is pushed on the call stack.`);
      break;
    }
    case 'resume':
      out.unshift(`Resume generator ${top.name} where it was suspended (line ${step.line}).`);
      break;
    case 'return':
      if (top.name === '<module>') out.push('The program finished.');
      else if (top.cls) out.push(`The class body of ${top.name} finished; its names become the class attributes.`);
      else out.push(`${where} returns ${top.ret ? valPhrase(top.ret, heap) : 'None'}; its frame is popped.`);
      break;
    case 'yield':
      out.push(`${where} yields ${top.yield ? valPhrase(top.yield, heap) : 'None'} and is suspended; its frame keeps its names.`);
      break;
    case 'exception':
      if (step.exc) out.push(`${step.exc.type}${step.exc.msg ? `: ${step.exc.msg}` : ''} raised in ${where}, line ${step.line}.`);
      break;
    default:
      out.push(`Next: line ${step.line}${where === 'module' ? '' : ` in ${where}`}.`);
  }
  return out;
}

/** Builds every step view of a trace. */
export function buildSteps(trace: RawTrace): StepView[] {
  return trace.steps.map((s, i) => {
    const prev = i > 0 ? trace.steps[i - 1] : undefined;
    const top = s.stack[s.stack.length - 1];
    const ptop = prev?.stack[prev.stack.length - 1];
    const prevLine = prev && ptop && top && ptop.id === top.id && prev.ev !== 'call' && prev.ev !== 'resume' ? prev.line : null;
    return {
      index: i,
      line: s.line,
      prevLine: prevLine === s.line && s.ev === 'line' ? null : prevLine,
      event: s.ev,
      where: frameWhere(top),
      diagram: buildDiagram(s, prev),
      summary: summarize(s, prev),
      stdout: trace.stdout.slice(0, s.out),
      ...(s.exc ? { exc: s.exc } : {}),
    };
  });
}
