/**
 * The mandatory lesson template (SPEC Part 4.2) as data. Single source for:
 *   - scripts/lint-content.mjs (Node, native type stripping — keep this file erasable TS
 *     with no imports)
 *   - the lesson layout (section numbering in the TOC)
 *   - docs/CONTRACTS.md and the content authoring guide
 * Authors write each section as an H2 with EXACTLY the heading below (or a listed alias),
 * in this order. Section 2 is rendered by the layout from front matter; authors never write it.
 * Owner: foundation.
 */

export interface TemplateSection {
  n: number;
  key: string;
  heading: string;
  aliases?: string[];
  /** Rendered by the layout from front matter; must NOT appear in the MDX. */
  auto?: boolean;
  /** MDX components that must appear inside this section. */
  requires?: string[];
  /** One-line author guidance. */
  guide: string;
}

export const FULL_TEMPLATE: TemplateSection[] = [
  { n: 1, key: 'why', heading: 'Why this matters', guide: '2–4 sentences: the real problem and what goes wrong without it.' },
  { n: 2, key: 'objectives', heading: 'Objectives and prerequisites', auto: true, guide: 'Rendered from front matter objectives + prerequisites.' },
  { n: 3, key: 'fits', heading: 'Where it fits', guide: 'What it builds on and what builds on it; a small diagram or sentence.' },
  { n: 4, key: 'intuition', heading: 'Intuitive explanation', guide: 'From absolute zero: analogy, concrete example, step-by-step reasoning.' },
  { n: 5, key: 'core', heading: 'Core explanation', aliases: ['Core explanation (theory)'], guide: 'Textbook-quality theory; define every term; wrong way vs right way.' },
  { n: 6, key: 'diagrams', heading: 'Diagrams and flows', guide: 'At least one captioned diagram with alt text and a reading guide.' },
  { n: 7, key: 'code', heading: 'Code laboratory', guide: 'Minimal → intermediate → advanced → real-world, with verified output.' },
  { n: 8, key: 'mental-model', heading: 'Mental model', guide: 'One memorable analogy or rule of thumb (flag simplifications).' },
  { n: 9, key: 'underneath', heading: 'How it works underneath', guide: 'One level deeper: interpreter, OS, database or network.' },
  { n: 10, key: 'misconceptions', heading: 'Misconceptions', guide: 'Wrong beliefs stated and corrected; hard topics add a still-confused callout.' },
  { n: 11, key: 'practice', heading: 'In practice', guide: 'How teams use it, tooling, when not to use it, performance/security notes.' },
  { n: 12, key: 'design', heading: 'Design perspective', aliases: ['Design perspective and comparison'], guide: 'Trade-offs, comparison table + decision tree, the design-review question.' },
  { n: 13, key: 'exercises', heading: 'Exercises', requires: ['Exercises'], guide: '3–8 exercises from recall to design; body is <Exercises />.' },
  { n: 14, key: 'quiz', heading: 'Quiz', requires: ['Quiz'], guide: '5–10 questions; body is <Quiz />.' },
  { n: 15, key: 'notes', heading: 'Engineering notes', aliases: ['Engineering notes and key points'], requires: ['KeyPoints'], guide: 'Terms, syntax, pitfalls, interview questions, then <KeyPoints />.' },
  { n: 16, key: 'references', heading: 'Go deeper', aliases: ['References'], requires: ['References'], guide: '<References /> renders the front matter references.' },
  { n: 17, key: 'checkpoint', heading: 'Checkpoint', aliases: ['Checkpoint and mastery checklist'], requires: ['Checkpoint', 'MasteryChecklist'], guide: '<Checkpoint> with 2–3 abilities, then <MasteryChecklist />.' },
];

/** Awareness lessons (SPEC 4.2, last paragraph): shorter, still complete. */
export const AWARENESS_TEMPLATE: TemplateSection[] = [
  { n: 1, key: 'why', heading: 'Why this matters', guide: 'Why an engineer should know this exists.' },
  { n: 2, key: 'objectives', heading: 'Objectives and prerequisites', auto: true, guide: 'Rendered from front matter.' },
  { n: 3, key: 'what', heading: 'What it is', guide: 'Plain-language explanation (≥150 words overall).' },
  { n: 4, key: 'example', heading: 'Example', aliases: ['Diagram', 'Example or diagram'], guide: 'One diagram or one concrete example.' },
  { n: 5, key: 'meet', heading: 'When you will meet this', guide: 'Where it shows up later in the curriculum or at work.' },
  { n: 6, key: 'quiz', heading: 'Quiz', requires: ['Quiz'], guide: 'A short quiz (≥3 questions); body is <Quiz />.' },
  { n: 7, key: 'notes', heading: 'Key points', aliases: ['Engineering notes'], requires: ['KeyPoints'], guide: '<KeyPoints /> (each emits a flashcard).' },
  { n: 8, key: 'references', heading: 'Go deeper', aliases: ['References'], requires: ['References'], guide: '<References />.' },
];

export function templateFor(awareness: boolean): TemplateSection[] {
  return awareness ? AWARENESS_TEMPLATE : FULL_TEMPLATE;
}

/** Minimum counts enforced for lessons marked `status: complete` (SPEC Part 17). */
export const MINIMUMS = {
  full: { words: 600, diagrams: 1, codeBlocks: 1, exercises: 3, maxExercises: 8, quiz: 5, maxQuiz: 10, keyPoints: 5, maxKeyPoints: 10, references: 2, objectives: 2 },
  awareness: { words: 150, diagrams: 0, codeBlocks: 0, exercises: 0, maxExercises: 8, quiz: 3, maxQuiz: 10, keyPoints: 3, maxKeyPoints: 10, references: 1, objectives: 1 },
} as const;

/** Heading text → id slug (matches github-slugger for plain ASCII headings). */
export function headingId(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}
