# Integration notes: s1-basics (content team, Stage 1 module "basics")

## 1. Stage overview file: `content/stages/1-python/stage.mdx`

The assignment called it "content/stages/1-python/overview"; the content collection contract is
`content/stages/<stageDir>/stage.mdx` (`stages` collection, `stageOverviewSchema`), so the overview
lives there. It is `status: draft` until the stage project guide, entry assessment and final exam
(owned by other teams) exist.

It imports `Mermaid` and `Callout` explicitly from `src/components/mdx/` so it renders even when the
host page does not pass `components`. Recommended change for the **home** team (owner of
`src/pages/learn/[stage]/index.astro`), so future stage overviews can use every MDX component
without imports:

```astro
---
import { mdxComponents } from '../../../components/mdx';
---
<Overview components={mdxComponents} />
```

## 2. Verification of lesson code

Until `scripts/verify-code.mjs` (runners team) lands, every lesson was verified the way
`docs/golden-lesson.md` §4 describes: every ` ```python run ` cell was run with CPython 3.13.1
(`python3 -I`) and in Pyodide (npm package 314.0.7, CPython 3.14.2) from Node, stdout compared byte for byte with
the ` ```output ` block; every exercise's tests pass on `solution` and fail on `starter`; quiz
`output` questions were executed; cells were type-checked with `mypy --strict` (2.4.1) and linted with
Ruff 0.17.4. Deliberate exceptions (intentionally buggy demo code, `exec` demos) are explained in the
lesson text.

Platform-dependent values (for example `sys.getsizeof` differs between 64-bit CPython and 32-bit
Pyodide) are never in runnable cells; they appear in static `text` blocks labeled with the build.

## 3. No shared-file changes needed so far
