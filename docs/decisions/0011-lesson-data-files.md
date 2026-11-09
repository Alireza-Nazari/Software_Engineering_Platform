# ADR-0011: Separate YAML data files per lesson (deviation from SPEC 4.3 "data.yaml")

- Status: accepted
- Decision: each lesson folder holds `quiz.yaml`, `flashcards.yaml` (key points + extra cards), `exercises.yaml` and optional `glossary.yaml` instead of one `data.yaml`. Each is its own Astro collection keyed by the lesson id, validated by zod schemas in `src/lib/content/schema.ts`.
- Rationale: smaller files are easier to review, can be linted independently, and quiz/exercise authors can work in parallel on the same lesson without conflicts.
