# Integration notes: s0-tools

No shared files were edited. Notes for the integrator and other teams:

1. **Project guide location.** The assignment gave this team `content/projects/stage-0/index.mdx`
   (CONTRACTS lists `content/projects/**` under home). It validates against
   `projectFrontmatterSchema` and the build loads it (`npx astro build` green). It uses only
   Markdown, ` ```mermaid ` fences and `<Callout>`, so the home team's `/projects/[slug]` page must
   render MDX with the standard MDX component map (as lesson pages do).
2. **Shiki has no `gitignore` grammar** in the installed `@shikijs/langs`; lessons use
   ` ```text title=".gitignore" `. If foundation wants highlighting, map `gitignore` → `ini` or
   add a grammar.
3. **Linter false positive:** `content-lint.mjs` flags `\bTODO\b` case-insensitively in prose, so a
   file name such as `todo.txt` trips "placeholder text", and so does Git's own term "todo list"
   for interactive rebase. Lessons renamed the file and write "to-do list" in prose; consider
   matching only uppercase `TODO` or ignoring inline code.
4. **verify-code (runners team):** every `python run` cell in these lessons was verified by hand
   with CPython 3.13.1 and Pyodide 3.14.2 and passes `mypy --strict`. Git/shell blocks are plain
   ` ```bash ` / ` ```text ` (not runnable) and come from real sessions recorded in the lesson text.
5. **Links to Stage 1** (`/learn/1-python/basics/`, `/learn/1-python/debugging/pdb-and-breakpoint/`,
   `/learn/1-python/tooling/formatters-and-linters/`, `/learn/1-python/basics/mutability-and-aliasing/`)
   are declared in `usedLater`/`forwardRefs`. No links to the provisional Stage 2+ plans were made.
