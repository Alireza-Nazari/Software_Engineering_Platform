# s0-tools progress

Team: s0-tools (content). Scope: Stage 0 modules `editor`, `git`, `python-environments`,
`learning-habits` (21 lessons) and the Stage 0 project guide (`content/projects/stage-0`).

## Done (each lesson: lint 0 errors / 0 warnings, cells verified on CPython 3.13.1 and Pyodide 3.14.2, mypy --strict clean, exercise tests pass on solutions and fail on buggy starters)

| Code | Lesson | Notes |
|---|---|---|
| 0.02.01 | s0/editor/vscode-essentials | Shortcuts and settings checked against VS Code 1.145 docs; `code` CLI flags from `code --help` (1.145.2) |
| 0.02.02 | s0/editor/vscode-debugging-and-remote | Real pdb session; launch.json/devcontainer.json checked against docs; remote steps not run (need a server/Docker) |
| 0.03.01 | s0/git/git-mental-model | Reproducible Git 2.48.1 session (fixed author/dates); Python rebuilds blob/tree/commit ids exactly |
| 0.03.02 | s0/git/first-repository | Real session incl. `git add -p` (answers via stdin) and a gitignore model checked against `git check-ignore` |
| 0.03.03 | s0/git/history-and-diffs | Reproducible session; difflib and blame models match Git output |
| 0.03.04 | s0/git/branches-and-the-commit-graph | Reproducible session incl. detached HEAD warning and rescue |
| 0.03.05 | s0/git/merging-and-conflicts | Reproducible session: fast-forward, ort merge, real conflict with zdiff3 and index stages, adjacent-line conflict, --ff-only/--no-ff |
| 0.03.06 | s0/git/rebasing-and-amending | Reproducible session: amend, rebase (ids reproduced in Python), fixup + autosquash (real to-do list via GIT_SEQUENCE_EDITOR=cat), squash, reflog recovery |
| project | content/projects/stage-0 | Business problem, requirements, architecture, 5 milestones with acceptance criteria, build guide, tests, debugging tasks, rubric, checklist. GitHub-side steps marked as not run (need an account) |

## Method

- Git outputs come from real sessions in a scratch directory (macOS, zsh, Git 2.48.1). Commit ids are
  reproducible because author/committer names and dates were fixed with `GIT_AUTHOR_*` /
  `GIT_COMMITTER_*`; long temp paths are shortened to `…` and the lessons say so.
- Python cells: run with `python3 -I` (CPython 3.13.1) and in Pyodide (Node), and type-checked with
  mypy 2.4.1 `--strict`.
- Because Stage 0 precedes Python, every code laboratory has a "Python before Stage 1" note and the
  exercises intro tells learners they may defer the coding exercises.
- Mermaid diagrams kept small (≤ 12 nodes, ≤ 3 sequence participants) after checking at 390 px.
