/// <reference types="astro/client" />
import type { LessonRenderContext } from './contracts/lesson';

declare global {
  namespace App {
    interface Locals {
      /**
       * Set by the lesson route before rendering MDX, read by the MDX wrappers
       * (Quiz, Exercises, Flashcards, KeyPoints, References, MasteryChecklist) so authors
       * write `<Quiz />` without props. See docs/CONTRACTS.md §Lesson context.
       */
      lesson?: LessonRenderContext;
    }
  }
}
export {};
