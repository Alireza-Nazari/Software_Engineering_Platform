/**
 * The MDX component map: every lesson can use these without importing them.
 * Passed to <Content components={mdxComponents} /> by the lesson route and other MDX pages.
 * Contracts: src/contracts/mdx.ts. Owner: foundation. Teams never edit this file; they
 * replace the island files the wrappers hydrate (see src/contracts/islands.ts).
 */
import Callout from './Callout.astro';
import Figure from './Figure.astro';
import Mermaid from './Mermaid.astro';
import CodeBlock from './CodeBlock.astro';
import RunnableCell from './RunnableCell.astro';
import PyViz from './PyViz.astro';
import Explorer from './Explorer.astro';
import Quiz from './Quiz.astro';
import Exercises from './Exercises.astro';
import Flashcards from './Flashcards.astro';
import KeyPoints from './KeyPoints.astro';
import References from './References.astro';
import Checkpoint from './Checkpoint.astro';
import MasteryChecklist from './MasteryChecklist.astro';
import Comparison from './Comparison.astro';
import DecisionTree from './DecisionTree.astro';
import Stepper from './Stepper.astro';
import Step from './Step.astro';
import MemoryDiagram from './MemoryDiagram.astro';
import Objectives from '../lesson/Objectives.astro';

export const mdxComponents = {
  Callout,
  Figure,
  Mermaid,
  CodeBlock,
  RunnableCell,
  PyViz,
  Explorer,
  Quiz,
  Exercises,
  Flashcards,
  KeyPoints,
  References,
  Checkpoint,
  MasteryChecklist,
  Comparison,
  DecisionTree,
  Stepper,
  Step,
  MemoryDiagram,
  /** Internal: inserted automatically by remark-lesson-template (template section 2). */
  Objectives,
};

export {
  Callout,
  Figure,
  Mermaid,
  CodeBlock,
  RunnableCell,
  PyViz,
  Explorer,
  Quiz,
  Exercises,
  Flashcards,
  KeyPoints,
  References,
  Checkpoint,
  MasteryChecklist,
  Comparison,
  DecisionTree,
  Stepper,
  Step,
  MemoryDiagram,
};
