# s0-shell progress

Team: s0-shell (content). Branch: `team/s0-shell`. Scope: Stage 0 module `shell` (11 lessons) and
`content/stages/0-environment/stage.mdx`.

## Done (2026-11-10)

| Lesson | Code | Lint | Cells (CPython 3.13.1 / Pyodide 3.14.2) | Exercise tests |
|---|---|---|---|---|
| unix-filesystem | 0.01.01 | 0 / 0 | 5 / 5 identical | 2 coding+debugging: solution passes, starter fails |
| permissions-and-links | 0.01.02 | 0 / 0 | 2 / 2 | 2: pass / fail |
| navigating-and-files | 0.01.03 | 0 / 0 | 2 / 2 | 2: pass / fail |
| searching | 0.01.04 | 0 / 0 | 2 / 2 | 2: pass / fail |
| pipes-and-text-processing | 0.01.05 | 0 / 0 | 2 / 2 | 2: pass / fail |
| redirection | 0.01.06 | 0 / 0 | 2 / 2 | 2: pass / fail |

Every lesson has the 17 sections, 6 exercises (incl. debugging, coding with tests, design with
rubric), 6 to 8 quiz questions with per-option explanations (Python `output` questions verified by
running them), 8 to 9 key points with flashcards, a glossary, 3 to 4 references and a checkpoint.

`stage.mdx` (Stage 0 overview with a roadmap Mermaid diagram) is written, `status: draft`: entry
assessment, stage cheat sheet, final exam and project guide are not part of this team's scope.

### How shell output was produced

All shell sessions were run in zsh 5.9 on macOS 26.6 (BSD userland) in a scratch directory and
pasted verbatim. Notes for reviewers:
- This agent harness defines `grep` and `find` as shell functions; sessions used the system tools
  (`command grep`, `command find`, i.e. `/usr/bin/grep` BSD grep 2.6.0 and `/usr/bin/find`).
- `ls` output was captured non-interactively (one name per line); sessions show `ls -1` or
  terminal-style columns captured with `ls -C`.
- Non-interactive zsh prefixes some errors with `(eval):1:`; the lessons say what an interactive
  terminal prints instead.
- Commands that change system state (`sudo …`, `mv -T` (GNU), `stat -c` (GNU), a crontab entry)
  are shown in blocks explicitly labeled "not run here".

### Checks run
- `node scripts/lint-content.mjs shell/`: 6 lessons, 0 errors, 0 warnings.
- `npx astro check`: 0 errors, 0 warnings (1 pre-existing hint).
- `npx astro build`: 829 pages, exit 0.
- `npm run coverage`: Stage 0 50/189 items, 6/32 lessons complete.
- Visual check (dev server, Playwright) at 390 px in light and dark for lessons 1, 2 and 6; three
  left-to-right Mermaid diagrams that were illegible at 390 px were redrawn.

### References
All references were opened and checked on 2026-11-10 except the Bash manual "Redirections" page
(lesson 0.01.06), which gnu.org rate-limited (HTTP 429 / timeouts); it is marked `verified: false`.
`refspecs.linuxfoundation.org` (FHS 3.0) blocks scripted access, so it is not cited; `hier(7)` is.
The GNU findutils manual moved: the old `html_mono/find.html` URL now serves a 404 page; the lesson
uses `manual/find.html` (findutils 4.11.0).

## Not done (next session, in plan order)
- 0.01.07 environment-and-config
- 0.01.08 shell-scripting
- 0.01.09 processes-and-jobs
- 0.01.10 network-and-archive-tools
- 0.01.11 package-managers
- Module-level worked example and cheat-sheet data for `shell`.

Next session: s0/shell/environment-and-config.
