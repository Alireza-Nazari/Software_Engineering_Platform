/**
 * Data shapes of the Python execution visualizer (SPEC 6.1). Owner: pyviz.
 *
 * Raw*  = what the Python tracer (tracer.py) emits as JSON, kept compact.
 * View* = what the UI and the diagram layout consume (built by model.ts).
 * The diagram model is a superset of MemoryDiagramProps (src/contracts/mdx.ts), so the static
 * <MemoryDiagram> and the live visualizer share one layout and one visual language.
 */
import type { MemoryState } from '../../contracts/mdx';

export type { MemoryState };

// ------------------------------------------------------------------ raw trace (from Python)

/** A value: inline primitive `['p', type, repr]` or reference to a heap object `['r', id]`. */
export type RawVal = ['p', string, string] | ['r', string];
/** `[name, value]`, or `[name, value, 'free']` for a name that lives in an enclosing function. */
export type RawLocal = [string, RawVal] | [string, RawVal, 'free'];

export interface RawFrame {
  /** Stable for the lifetime of the frame ("f3"). */
  id: string;
  /** Code name: '<module>', a function name, a class name (class body), '<lambda>', '<genexpr>'. */
  name: string;
  line: number;
  locals: RawLocal[];
  /** Value being returned (event 'return' of this frame). */
  ret?: RawVal;
  /** Value being yielded (event 'yield' of this generator frame). */
  yield?: RawVal;
  /** The frame belongs to a generator. */
  gen?: boolean;
  /** The frame executes a class body. */
  cls?: boolean;
}

export type RawObj =
  | { k: 'seq' | 'set'; t: string; items: RawVal[]; more: number }
  | { k: 'dict'; t: string; entries: [RawVal, RawVal][]; more: number }
  | { k: 'inst'; t: string; attrs: [string, RawVal][] }
  | { k: 'class'; t: 'type'; name: string; bases: string[]; mro: string[]; attrs: [string, RawVal][] }
  | { k: 'func'; t: 'function'; name: string; params: string; cells: [string, RawVal][]; builtin?: boolean }
  | { k: 'gen'; t: string; name: string; state: 'created' | 'running' | 'suspended' | 'closed' | string; line?: number; attrs: [string, RawVal][] }
  | { k: 'iter'; t: string; target: RawVal; index: number | null; exhausted?: boolean }
  | { k: 'prim' | 'other'; t: string; value: string };

export type RawEvent = 'line' | 'call' | 'resume' | 'return' | 'yield' | 'exception';

export interface RawStep {
  /** Line of the innermost frame: about to run ('line'), or where the event happened. */
  line: number;
  ev: RawEvent;
  /** Outermost (module) first. */
  stack: RawFrame[];
  heap: Record<string, RawObj>;
  /** Length of stdout printed before this step. */
  out: number;
  exc?: { type: string; msg: string };
}

export interface RawTrace {
  steps: RawStep[];
  stdout: string;
  /** Uncaught exception or syntax error. */
  error: { type: string; msg: string; line: number | null } | null;
  /** The step limit stopped the program. */
  truncated: boolean;
  limit: number;
}

export interface TraceOptions {
  /** Draw ints, strs, floats … as heap objects instead of inline values. */
  objects?: boolean;
  maxSteps?: number;
}

// ------------------------------------------------------------------ diagram model (shared)

/** A name in a frame. Superset of MemoryName: may hold an inline value instead of a ref. */
export interface DiagramName {
  name: string;
  ref?: string;
  /** Inline value text (primitive drawn in the frame). */
  value?: string;
  state?: MemoryState;
  /** 'free': the name lives in an enclosing function (closure). 'return'/'yield': pseudo-name. */
  kind?: 'free' | 'return' | 'yield';
}

export interface DiagramFrame {
  /** Default 'Global frame'. */
  label?: string;
  names: DiagramName[];
  /** The innermost (running) frame. */
  active?: boolean;
  /** Muted: e.g. a frame waiting for a call to return. */
  id?: string;
}

/**
 * A cell: plain value text, or an object form that may refer to another object (`ref`) and/or
 * carry a highlight state. Superset of MemoryItem (whose object form always has `ref`).
 */
export type DiagramItem = string | { ref?: string; label?: string; state?: MemoryState };

/** A key/value row: dict entries (key is a value) or attributes (key is a name). */
export interface DiagramRow {
  key: DiagramItem;
  val: DiagramItem;
  keyIsName?: boolean;
  state?: MemoryState;
}

export interface DiagramObject {
  id: string;
  type: string;
  note?: string;
  value?: string;
  items?: DiagramItem[];
  /** Show 0-based indices above the cells (list, tuple). */
  indexed?: boolean;
  rows?: DiagramRow[];
  /** Hidden items/rows count ("+3 more"). */
  more?: number;
  state?: MemoryState;
}

export interface DiagramModel {
  frames: DiagramFrame[];
  objects: DiagramObject[];
}

// ------------------------------------------------------------------ step view (UI)

export interface StepView {
  index: number;
  line: number;
  /** Line that ran just before this step, in the same frame (for the "just ran" marker). */
  prevLine: number | null;
  event: RawEvent;
  /** Innermost frame name for display ("fact", "module"). */
  where: string;
  diagram: DiagramModel;
  /** Plain-language sentences: what this step did. Used by the caption, text mode and aria-live. */
  summary: string[];
  stdout: string;
  exc?: { type: string; msg: string };
}
