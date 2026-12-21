# SE Academy — handoff for a new agent

Start here. This file says what the product is, what state it is in, how to run it, how to continue it,
and which prompt to use. It was written on 2026-12-22 and checked against the repository that day.
When it disagrees with an older note (`docs/RESUME.md`, old `PROGRESS.md` entries), this file is newer.
When it disagrees with `SPEC.md` about what the product should be, `SPEC.md` wins.

Contents: [1 Product](#1-what-the-product-is) · [2 State](#2-current-state) ·
[3 Documents](#3-which-document-answers-what) · [4 Server setup](#4-set-up-on-a-new-machine) ·
[5 Code map](#5-code-map) · [6 A lesson](#6-what-a-lesson-is) · [7 Pipeline](#7-how-lessons-are-made) ·
[8 Owner's rules](#8-the-owners-rules) · [9 Known problems](#9-known-problems) ·
[10 Work list](#10-what-to-do-next) · [11 Prompts](#11-prompts-to-paste) · [12 Videos](#12-lesson-videos)

---

## 1. What the product is

SE Academy is an offline-first web platform that takes a learner from absolute beginner to a mid-level
software engineer. Python is the main language. It is meant to be a personal university, laboratory,
encyclopedia and playground in one site, not a list of tutorials.

- **Curriculum:** 10 stages, 2,167 planned lessons, covering all 4,814 items of `syllabus/concept-map.md`.
- **Runs in the browser:** Python (Pyodide), SQL (sql.js) and TypeScript cells, a Python execution
  visualizer and interactive explorers.
- **Learning systems:** quizzes, exercises with tests, FSRS flashcards, evidence-based mastery,
  search, glossary, knowledge graph, notes and bookmarks.
- **Private:** a static site with no server, account, telemetry or CDN. Learner data stays in IndexedDB.
- **Offline:** service worker plus a downloadable offline zip.

Stack: Astro 7 (static output), MDX, React 19 islands, Tailwind 4, Dexie, Pagefind, Vitest, Playwright.

## 2. Current state

**Platform: built and working.** All routes exist. On 2026-12-22 the content linter reported 0 errors
(50 warnings) and all 412 unit tests passed, also on a fresh clone. The type check fails (section 9). `npm run build` also passed: 3,003 pages
in about 15 minutes on a busy 16 GB Mac.

**Content: about half written.**

| Stage | Folder | Planned | Complete | Marked draft | Not on the main branch |
|---|---|---:|---:|---:|---:|
| 0 Environment and tooling | `0-environment` | 32 | 31 | 1 | 0 |
| 1 Python | `1-python` | 194 | 152 | 42 | 0 |
| 2 Data structures and algorithms | `2-dsa` | 180 | 90 | 90 | 0 |
| 3 Systems, OS and networking | `3-systems` | 206 | 155 | 48 | 3 |
| 4 Databases | `4-databases` | 238 | 34 | 22 | 182 |
| 5 Backend, web and testing | `5-backend` | 300 | 123 | 156 | 21 |
| 6 Design and architecture | `6-design` | 238 | 95 | 13 | 130 |
| 7 Infrastructure and security | `7-infrastructure` | 321 | 51 | 8 | 262 |
| 8 Distributed systems | `8-distributed` | 301 | 17 | 3 | 281 |
| 9 Professional practice | `9-practice` | 157 | 20 | 3 | 134 |
| **Total** | | **2,167** | **768** | **386** | **1,013** |

- **Marked draft:** the lesson is on the main branch but its front matter still says `status: draft`, so
  its syllabus items do not count as covered. At least some of these were already reviewed and revised
  (check with `git log -- <lesson folder>`). They need a status check, not a rewrite.
- **Not on the main branch:** 266 of these 1,013 already have a branch named
  `team/l-<lesson id with / as ->`. 247 are finished drafts waiting for review: mostly stages 4 and 6.
  19 are unfinished (last commit starts with `WIP`). About 747 lessons have not been started.
- Syllabus coverage: 1,751 of 4,814 items (36.3%), last calculated 2026-12-14.

Regenerate these numbers with `npm run coverage`, then read `coverage/report.md`.

All 266 draft branches are on GitHub (pushed 2026-12-22). Look for an existing branch before you draft a
lesson, or you will write it twice.

## 3. Which document answers what

| Question | Read |
|---|---|
| What must the product be? Full original build prompt, all requirements | `SPEC.md` (`MASTER-PROMPT.md` is an identical copy) |
| What must the curriculum contain? | `syllabus/concept-map.md` |
| What does a perfect lesson look like? | `docs/golden-lesson.md` and `content/stages/1-python/basics/mutability-and-aliasing/` |
| How do I write a lesson, file by file? | `content/README.md` |
| Drafting instructions for an agent | `docs/codex-brief.md` |
| How is a lesson reviewed and scored? | `docs/review-rubric.md` |
| Which components, schemas and contracts exist? | `docs/CONTRACTS.md` |
| How is the code structured, and why? | `docs/architecture.md`, `docs/decisions/` (ADRs) |
| What was done so far? | `PROGRESS.md` (long log; the end is newest), `docs/progress/` |
| Agent workflow scripts and old run notes | `.claude/workflows/`, `.claude/memory/` |

## 4. Set up on a new machine

Needs: Git, Node 24 (minimum 22.23.4), Python 3.13, a C compiler, and ideally `uv`. Allow 10 GB of disk,
and 16 GB of RAM if several agents will work at once.

```bash
git clone https://github.com/Alireza-Nazari/Software_Engineering_Platform.git   # private: needs access
cd Software_Engineering_Platform
git checkout -b master origin/main     # the lesson scripts only work on a branch called "master"
npm ci                                 # also copies the Python and SQL runtimes to public/runtimes/
npm run syllabus                       # REQUIRED first: creates coverage/plan.json, which is not in Git
npm run dev                            # http://localhost:4321
```

Make local copies of the draft branches, because the scripts only look at local ones:

```bash
git for-each-ref --format='%(refname:lstrip=3)' refs/remotes/origin/team/ |
  while read -r b; do git branch --track "$b" "origin/$b" 2>/dev/null; done
```

| Check | Command |
|---|---|
| One lesson | `npm run lint:content -- <lesson folder>` and `node scripts/verify-code.mjs <lesson folder>` |
| Content rules, all lessons | `npm run lint:content` |
| Types | `npm run check` |
| Unit tests | `npm test` |
| Browser tests | `npx playwright install chromium`, then `npm run test:e2e` |
| Site build | `npm run build` (output in `dist/`) |
| Everything except browser tests | `npm run syllabus && npm run verify` |

**To host it:** serve `dist/` with any static web server over HTTPS. HTTPS is needed for the service
worker. No database or backend is involved. If the server also sends
`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, stopping
Python code and `input()` work better (`docs/decisions/runners-002-runtime-architecture.md`); test the
site after adding them.

**Git:** the owner's Mac works on `master`; GitHub's default branch is `main`. They are the same history.
Push with `git push origin master:main`, only when the owner has agreed to it. Never force-push.

## 5. Code map

| Path | What it holds |
|---|---|
| `content/stages/<stage>/<module>/<lesson>/` | Lessons |
| `content/projects/` | Practical projects (only stage 0 so far) |
| `syllabus/` | The source syllabus and the lesson plan inputs |
| `src/pages/`, `src/layouts/` | Routes and page shells |
| `src/components/mdx/` | Components used inside lessons |
| `src/components/explorers/`, `pyviz/`, `runners/` | Interactive labs, Python visualizer, code cells |
| `src/contracts/` | Shared types. Change these only with care: everything depends on them |
| `src/lib/`, `src/workers/`, `src/sw/` | Logic, code-running workers, service worker |
| `src/generated/`, `coverage/` | Mostly generated. Do not edit by hand |
| `scripts/` | Syllabus parser, planner, linter, code verifier, coverage, lesson pipeline |
| `tests/` | Unit and Playwright tests |
| `offline/` | Offline zip launchers |

## 6. What a lesson is

A folder with `index.mdx`, `quiz.yaml`, `flashcards.yaml`, `exercises.yaml` and optionally `glossary.yaml`.
`index.mdx` follows a fixed 17-section template (SPEC Part 4). In short, every lesson has:

- Four passes: concrete example, general idea, mechanism underneath, design consequences.
- Diagrams with alt text, a caption and a reading guide.
- Complete code whose shown output came from really running it.
- 5–10 quiz questions with an explanation for every option, 5–10 flashcards and 3–8 exercises. Every
  solution must pass its tests, and every starter must fail them.
- 2–5 real references. Never invent a URL, flag or API. Unchecked links get `verified: false`.
- Every syllabus item the plan assigns to it.

The bar: a senior engineer finds nothing wrong, and a beginner can follow every step without help.

A lesson becomes `status: complete` only when the linter and code verifier are clean **and** it passed review.

## 7. How lessons are made

One branch per lesson, ideally in its own Git worktree:

1. **Select.** `node scripts/select-lessons.mjs 4 6` lists missing lessons of stages 4 and 6, with existing
   drafts first. `--drafted` lists only those with a draft; `--undrafted` lists the rest.
2. **Draft** on `team/l-<id with / as ->`, following `docs/codex-brief.md`.
3. **Verify.** A second agent runs every command, fixes errors and simplifies the text for beginners.
4. **Review.** A strong model that did not write the lesson scores it with `docs/review-rubric.md`.
5. **Revise** when overall, accuracy or pedagogy scores below 8, or any factual error was found. Then review again.
6. **Merge.** `node scripts/merge-lessons.mjs <branch> [<branch> ...]` merges only lessons that pass the
   checks. Add `--build` to every third batch or so.
7. Update `PROGRESS.md`.

The owner automated this with two tools:

- `.claude/workflows/se-academy-content-wf_89a5a9c4-363.js`: a Claude Code workflow for steps 3–7. Arguments:
  `{stages:[4], max:3, batch:6, noCodex:true}`. **Before using it, change the `REPO` constant near the top:
  it points to a folder on the owner's Mac.** Run at most one workflow per stage, or they collide.
- `scripts/codex-drafter.py`: runs Codex CLI drafts in the background, for example
  `python3 scripts/codex-drafter.py --workers 6 --queues 4,7 5,6,3`. It writes to `../.sea-drafts/`. To stop
  it, create `.git/sea-drafter.stop`.

Roles so far: Codex or Sonnet drafts, Sonnet verifies and revises, Opus reviews. With other models, keep the
one rule that matters: the reviewer is a strong model and never the author.

Lessons learned the hard way:

- Do scratch work in one `mktemp -d` folder outside the lesson and delete it afterwards. Agents filled the
  disk several times.
- Lesson agents must not start dev servers, build the site or copy the repository.
- On a 16 GB machine, use about 6 Codex workers and 2–3 lessons at once per workflow.
- Commit unfinished work with a message starting with `WIP`, so the next agent can find it.

## 8. The owner's rules

1. **No paid APIs or API keys.** Use subscription logins only (Claude Code, Codex with ChatGPT). At a usage
   limit, wait for the reset.
2. **Never lower quality** to save tokens or time. Every lesson is reviewed.
3. **Stage order:** work on stages 2–7. Do not start stages 8 and 9 until the owner says so.
4. **Ask how much of the usage limit you may use** before starting a large run, and stop at that point.
5. "Run it" means: start the website. It does not mean: start producing lessons.
6. Use `ada` as the example user. Never put real names, home folders or hostnames in lessons or videos.
7. Use plain American English, short sentences, no filler, no marketing tone and no emoji in lessons.
8. Everything in SPEC Part 18 ("Forbidden") applies.

## 9. Known problems

| Problem | Detail |
|---|---|
| GitHub Actions fails on every push | `.github/workflows/ci.yml` runs the linter before `coverage/plan.json` exists. Add an `npm run syllabus` step after `npm ci`. `npm run verify` has the same problem on a fresh clone. Later CI steps have not been reached, so they may have their own failures |
| Type check fails | `npm run check` reports 196 errors, so `npm run verify` stops there. 194 are in example files inside stage 5 lessons (React, Next.js, JavaScript), which the project's type check should not include because their packages are not installed here. Exclude `content/stages` example files in `tsconfig.json`, but keep checking them some other way. The other 2 are in `src/pages/learn/[stage]` and need a real fix |
| 386 lessons still marked draft | See section 2 |
| Stage content is thin | Stage overviews exist only for stages 0 and 1, and a project only for stage 0. Overviews, projects, cheat sheets and exams for the rest are required by SPEC Part 4.4 and Part 11 |
| Offline download is too large | The core offline bundle is 130 MB; SPEC Part 12 allows 50 MB. The build only warns about it |
| `CONTRIBUTING.md` is missing | Required by SPEC Part 17 |
| Old branches | `team/pilot-*`, `worktree-wf_*` and branches ending in `-w2`, `-w5` and similar are leftovers. Do not merge them. Ask before deleting |
| Lessons were tested on macOS | Some outputs may differ on Linux. Fix a mismatch by checking it, not by deleting the example |

## 10. What to do next

1. Fix CI and the type check as described in section 9 and get CI green.
2. Review, revise and merge the 247 finished drafts (stage 4: about 110, stage 6: about 90). This is the
   cheapest progress available.
3. Go through the 386 lessons marked draft: check each one, fix what fails, then set `status: complete`.
4. Write the missing lessons of stages 3, 5, 4, 6 and 7.
5. Add overviews, projects, cheat sheets and exams per stage.
6. Finish the platform: smaller offline bundle, editor upgrade (CodeMirror), Lighthouse at 95 or better, accessibility (WCAG 2.1 AA),
   offline zip on Windows and Linux, `CONTRIBUTING.md`.
7. Stages 8 and 9, when the owner agrees.
8. Final audit against SPEC Part 17.

## 11. Prompts to paste

### Main prompt: give this to the new agent first

> You are taking over SE Academy, an offline-first software engineering academy. Read `HANDOFF.md` completely,
> then `SPEC.md`, `docs/CONTRACTS.md` and `docs/review-rubric.md`. Set the project up as described in
> HANDOFF section 4 and run the linter, type check, unit tests and build on this machine.
> Report the real results, including failures. Known failures are listed in HANDOFF section 9.
>
> Then work through HANDOFF section 10 in order. Follow the owner's rules in section 8 without exception:
> no paid API keys, no loss of quality, and no stage 8 or 9 work without permission. Never present something as
> working or verified unless you ran it. Do not push, force-push, or delete branches without asking me.
> Before a large lesson run, tell me how many lessons you plan to do and ask how much usage you may spend.
>
> At the end of each session, leave the build passing, update `PROGRESS.md` and the numbers in HANDOFF
> section 2, commit, and tell me what is finished, what failed and what comes next.

### Finish the existing drafts

> Read `HANDOFF.md` sections 6–8 and `docs/review-rubric.md`. Run
> `node scripts/select-lessons.mjs --drafted <stage>`. For each lesson on the list: check out its branch in a
> worktree, run the linter and code verifier, and correct every error. Have a strong reviewer that did not write
> the lesson score it with the rubric. Revise and review again until it scores 8 or more with no factual errors.
> Set `status: complete`, commit, and merge with `scripts/merge-lessons.mjs`. Work in batches of 6 and report
> the scores of each batch.

### Write one new lesson

> Read `docs/codex-brief.md` and follow it exactly. Write lesson `<lesson id>` on branch
> `team/l-<lesson id with / as ->`. Look up its title, syllabus items and minutes in `coverage/plan.json`.
> Write only inside its lesson folder. Run every code example and paste the real output. Finish when
> `npm run lint:content -- <folder>` and `node scripts/verify-code.mjs <folder>` report no errors.

### Review one lesson

> You did not write this lesson. Read `docs/review-rubric.md`, then review `<lesson folder>` against it. Run the
> code, check facts against official documentation, and read it once as a complete beginner. Give scores from 0
> to 10 for accuracy, depth, pedagogy, exercises and quiz, diagrams, references and overall. List every factual
> error and every required fix with its exact location. Do not edit the lesson.

### Audit the lessons marked draft

> Read `HANDOFF.md` sections 2 and 6. List lessons with `status: draft` on the main branch for stage `<n>`. For
> each one, run the linter and code verifier, check the Git log for an earlier review, and review it against
> `docs/review-rubric.md` if none is recorded. Fix problems. Set `status: complete` only when it passes. Give me a
> table of lesson, result and reason.

### Work on the platform

> Read `HANDOFF.md` section 5, `docs/architecture.md`, `docs/CONTRACTS.md` and the related ADRs. Implement
> `<feature or fix>`. Keep existing contracts working, add tests, use the design tokens in `src/styles/`, and keep
> everything working offline. Record significant decisions in `docs/decisions/`. Check the result in a real
> browser on desktop and mobile sizes, then run the checks from section 4.

More prompts (deepen a stage, verify coverage, fix and polish, learner feedback) are in SPEC Part 19.

## 12. Lesson videos

Two narrated videos exist: 0.01.01 "The Unix file system" (12:57) and 0.01.02 "Permissions, ownership, sudo and
symbolic links" (15:28). Both are 1920×1080 at 60 fps.

- **Their source is not in this repository.** It is in two separate local Git projects on the owner's Mac,
  `se-academy-videos/unix-filesystem` and `se-academy-videos/permissions-and-links`. Ask for them if needed.
- The full prompts for both videos are in `docs/video-prompts/`.
- Made with Remotion 4 (video) and OmniVoice (local text-to-speech). Company use of Remotion can require a
  paid license; check its terms.
- **Look:** near-black background with soft lavender, gold, sky, teal and rose accents. Light font weights, thin
  borders, wide margins, one idea per screen. The owner rejected a version that was bold and crowded.
- **Voice:** "voice O", a calm British male voice. Check every line with speech-to-text, because it sometimes
  drops spelled-out symbols such as `../bin`.
- Do not use Higgsfield.
