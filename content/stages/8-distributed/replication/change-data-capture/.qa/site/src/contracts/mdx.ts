/**
 * MDX component prop contracts — FINAL. Content teams write against these props; owning
 * teams replace the implementation files in place but never rename or remove a prop.
 * Additive optional props are allowed after an integrator review (docs/CONTRACTS.md).
 *
 * Every component is available in every lesson without an import (the map lives in
 * src/components/mdx/index.ts). Owner of this file: foundation.
 */
import type { ExercisesFile, QuizQuestion, KeyPoint, Reference, Exercise } from '../lib/content/schema';

// ---------------------------------------------------------------- prose

export const CALLOUT_TYPES = ['note', 'tip', 'warning', 'misconception', 'design', 'deeper', 'still-confused'] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

/** `<Callout type="misconception" title="A list is a linked list">…markdown…</Callout>` */
export interface CalloutProps {
  type: CalloutType;
  /** Defaults to the type label ("Note", "Misconception", "Still confused?"). */
  title?: string;
  /** `deeper` and `still-confused` are collapsible by default; others are not. */
  collapsible?: boolean;
  /** Initial state when collapsible. Default false. */
  open?: boolean;
}

/**
 * `<Figure caption="…" alt="…">` wraps a diagram (Mermaid, SVG, image, explorer) and adds a
 * numbered caption, an optional reading guide (named slot "guide") and SVG/PNG download.
 *   <Figure caption="Two names, one list">
 *     <Mermaid code={`…`} alt="…" />
 *     <Fragment slot="guide">**Components:** … **Flow:** … **Steps:** … **Why:** …</Fragment>
 *   </Figure>
 */
export interface FigureProps {
  caption: string;
  /** Text alternative for the whole figure; required when the child is an image or raw SVG. */
  alt?: string;
  /** Image path (relative to the lesson folder via import, or under /public). Optional: children win. */
  src?: string;
  /** Show the SVG/PNG download buttons. Default true. */
  download?: boolean;
  /** Anchor id; defaults to a slug of the caption. */
  id?: string;
  /** Let the figure use the full content width instead of the reading measure. */
  wide?: boolean;
}

/** ```mermaid fences become this; can also be written directly. Rendered client-side (ADR-0004). */
export interface MermaidProps {
  code: string;
  /** Accessible description of the diagram (what it shows, not how it looks). */
  alt?: string;
  /** When set and not inside a <Figure>, the diagram renders as its own captioned figure. */
  caption?: string;
  title?: string;
}

/** `<CodeBlock code={…} lang="python" title="app.py" highlight="2,4-5" />` — same chrome as fences. */
export interface CodeBlockProps {
  code: string;
  lang: string;
  title?: string;
  /** Line ranges to highlight: "1,3-5". */
  highlight?: string;
  /** Render +/- prefixed lines as a diff. */
  diff?: boolean;
  showLineNumbers?: boolean;
}

// ---------------------------------------------------------------- runnable code (owner: runners)

export type RunnableLang = 'python' | 'sql' | 'ts';

/**
 * ```python run   (+ a following ```output block)   or   <RunnableCell lang="python" code={…} />
 */
export interface RunnableCellProps {
  lang: RunnableLang;
  code: string;
  /** Expected output (from the ```output fence). Shown and compared with the actual output. */
  expected?: string;
  /** Named setup fixture: for SQL a seed database id, for Python a module preloaded first. */
  setup?: string;
  /** RNG seed passed to the runtime so random output is reproducible. */
  seed?: string;
  /** Label in the cell header (e.g. a file name). */
  title?: string;
  /** Output is non-deterministic; scripts/verify-code.mjs skips the comparison. */
  nocheck?: boolean;
}

// ---------------------------------------------------------------- visualizer (owner: pyviz)

/** `<PyViz code={`…`} title="Aliasing" />` — step-through execution visualizer (SPEC 6.1). */
export interface PyVizProps {
  code: string;
  title?: string;
}

// ---------------------------------------------------------------- explorers (owners: lab-ds, lab-sys)

/**
 * `<Explorer id="hash-table" initialKeys={['a','b']} />` — resolves the explorer from the
 * registry (src/components/explorers/<id>/index.tsx). Any extra props are passed through to
 * the explorer as its initial state; they must be JSON-serializable.
 */
export interface ExplorerEmbedProps {
  id: string;
  /** Optional caption shown under the explorer. */
  caption?: string;
  [initialProp: string]: unknown;
}

// ---------------------------------------------------------------- assessment (owner: review)

/** `<Quiz />` reads the lesson's quiz.yaml. Explicit `questions` override (used by /design, exams). */
export interface QuizProps {
  /** Lesson id; defaults to the current lesson. */
  lesson?: string;
  questions?: QuizQuestion[];
  title?: string;
}

/** `<Exercises />` reads exercises.yaml. `ids` renders a subset, in that order. */
export interface ExercisesProps {
  lesson?: string;
  ids?: string[];
  exercises?: ExercisesFile['exercises'];
}

/** `<Flashcards />` previews the lesson's cards (key-point cards + extra cards). */
export interface FlashcardsProps {
  lesson?: string;
}

// ---------------------------------------------------------------- notes, references, checkpoint

/** `<KeyPoints />` renders the key points of flashcards.yaml (each is also a flashcard). */
export interface KeyPointsProps {
  lesson?: string;
  points?: KeyPoint[];
}

/** `<References />` renders front matter `references` with full SPEC Part 8 metadata. */
export interface ReferencesProps {
  lesson?: string;
  items?: Reference[];
}

/**
 * `<Checkpoint>` — "You can move on when you can…". Children: a Markdown list of 2–3 abilities.
 * Followed by `<MasteryChecklist />` in section 17.
 */
export interface CheckpointProps {
  title?: string;
}

/** `<MasteryChecklist />` — measurable outcomes from front matter `mastery`; self-check is evidence. */
export interface MasteryChecklistProps {
  lesson?: string;
}

// ---------------------------------------------------------------- object-reference diagram

/** Highlight state: `changed`/`new` = touched by this step (accent), `garbage` = unreachable (dashed). */
export type MemoryState = 'changed' | 'new' | 'garbage';
/** A cell inside a container object: a plain value (`'1'`) or a reference to another object. */
export type MemoryItem = string | { ref: string; label?: string; state?: MemoryState };
export interface MemoryName {
  name: string;
  /** Id of the object this name refers to. */
  ref?: string;
  state?: MemoryState;
}
export interface MemoryObject {
  id: string;
  /** Type label shown in the box header: 'list', 'int', 'tuple', 'str' … */
  type: string;
  /** Short annotation after the type, e.g. 'id 0x…a0' or 'immutable'. */
  note?: string;
  /** Scalar value text (for int, str, …). Ignored when `items` is set. */
  value?: string;
  /** Container slots, left to right. */
  items?: MemoryItem[];
  state?: MemoryState;
}
/**
 * `<MemoryDiagram alt="…" frames={[{ label: 'Global frame', names: [{ name: 'a', ref: 'L' }] }]}
 *   objects={[{ id: 'L', type: 'list', items: ['1', '2'] }]} />`
 * Build-time SVG of names (frames) and objects with "refers to" arrows (SPEC 6.1, 7.2).
 */
export interface MemoryDiagramProps {
  /** Text alternative: which names refer to which objects, in words. Required. */
  alt: string;
  frames: { label?: string; names: MemoryName[] }[];
  objects: MemoryObject[];
  /** Show the legend row ("refers to", highlight meanings). Default true. */
  legend?: boolean;
}

// ---------------------------------------------------------------- comparison & decision

/**
 * `<Comparison caption="list vs tuple" columns={['list','tuple']} rows={[{ label: 'Mutable', cells: ['yes','no'] }]} />`
 * Cells are inline Markdown. `recommend` marks a column as the usual default (shown with a label, not color only).
 */
export interface ComparisonProps {
  caption?: string;
  columns: string[];
  rows: { label: string; cells: string[] }[];
  /** Index into `columns` of the usual default choice. */
  recommend?: number;
}

export interface DecisionLeaf {
  answer: string;
  why?: string;
  /** Lesson id to link to. */
  lesson?: string;
}
export interface DecisionQuestion {
  question: string;
  options: { label: string; next: DecisionNode }[];
}
export type DecisionNode = DecisionQuestion | DecisionLeaf;

/** `<DecisionTree title="Which collection?" root={{ question: '…', options: [...] }} />` */
export interface DecisionTreeProps {
  title?: string;
  root: DecisionNode;
}

/**
 * `<Stepper title="What happens on append">` with `<Step title="…">markdown</Step>` children.
 * Progressive enhancement: without JS all steps are listed; with JS one step at a time.
 */
export interface StepperProps {
  title?: string;
}
export interface StepProps {
  title: string;
}

export type { Exercise };
