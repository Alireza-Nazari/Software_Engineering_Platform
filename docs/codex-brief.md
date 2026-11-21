# Codex lesson brief (shared by every lesson)

You are drafting ONE lesson for SE Academy. The lesson ID is given in your prompt; for example, `s2/hash-tables/open-addressing`.

## Read first
- `docs/golden-lesson.md`: the standard and checklist.
- The golden lesson: `content/stages/1-python/basics/mutability-and-aliasing/`. Read `index.mdx` and its YAML files.
- `SPEC.md` Part 4 (template and front matter), Part 5 (pedagogy) and Part 7 (diagram rules and required diagrams per topic type).
- `docs/CONTRACTS.md`: the content layout and component contracts.
- `coverage/plan.json`: your lesson's title, syllabus items, minutes, prerequisites, previous and next lessons and awareness flag.
- `coverage/syllabus.json`: the exact text of each syllabus item your lesson covers. Teach every one of them.
- One or two already-written lessons in the same module, if any exist. Match their style and do not repeat what they cover.

## Write only inside your lesson folder
Write only `content/stages/<stageDir>/<module>/<slug>/`, containing `index.mdx`, `quiz.yaml`, `flashcards.yaml` and `exercises.yaml`, plus any example files the contracts allow there. Never edit any other file, other lessons included.

## Content rules
1. Use all 17 sections of the template, in order, with full front matter.
2. **Write for a beginner first.**
   - Use short sentences and one idea per paragraph.
   - Teach in four passes: a concrete example first, then the general idea, then the mechanism underneath, then the design consequences.
   - Define every term on first use.
   - Avoid heavy qualification and abstract phrasing. If a sentence needs three caveats, split it or move the caveats to a "Deeper dive" callout.
3. **Size the lesson to its estimated minutes.**
   - Main prose runs about 70–110 words per planned minute.
   - Never pad. A 30-minute lesson is not a 9,000-word chapter.
   - Keep `estimatedMinutes` equal to the plan value unless it is clearly wrong; if you change it, explain why in an MDX comment.
4. **Diagrams:**
   - Use at least the required diagram types for the topic type (SPEC Part 7 table).
   - Prefer variety: memory or structure drawings, a Stepper with state after each step, sequence and state diagrams, an `<Explorer>` or `<PyViz>` where one fits.
   - Every diagram has a caption and a one-sentence reading guide.
5. **Code and commands:**
   - Show complete, runnable examples with real output that you produced by running them.
   - This machine runs macOS, zsh, Python 3.13 and `cc`. Mark Linux-only commands clearly.
   - If your sandbox blocks a command (process inspection, sockets, network), do NOT paste the sandbox error as if it were real behavior. Put `<!-- RUN-OUTSIDE: <exact command> -->` where the output belongs; the verifier will run it and paste the real output.
   - Keep outputs deterministic, or mark them as varying (PIDs, timings, addresses).
6. **Quiz:**
   - 5–10 questions in `quiz.yaml`.
   - Plausible distractors, with an explanation for every option.
   - Vary which position holds the correct answer.
   - At least two questions target misconceptions.
7. **Flashcards:** 5–10 key points in `flashcards.yaml`, each a front/back pair.
8. **Exercises:**
   - 3–8 exercises, from recall to apply, analyze and design.
   - Each has progressive hints and a solution; coding ones also get tests, and the debugging one gets a buggy starter.
   - Every solution must pass its tests and every starter must fail them.
9. **Misconceptions:** stated in the learner's own words, then corrected.
10. **"Still confused?":** include it for hard concepts.
11. **References:**
    - 2–5 real, specific references with full metadata: title, author or organization, type, URL, section, version, why it is useful, free or not, and whether it can be stored offline.
    - Never invent a URL, man page, chapter or flag.
    - If you cannot verify a URL, set `verified: false`.
12. **Accuracy:**
    - State versions.
    - When unsure, check the official docs, or leave the claim out.
    - Use original prose and original exercises; never copy from books or courses.
13. **Language:** American English, active voice, no filler, no marketing tone, no emoji.

## Finish
Run `node scripts/lint-content.mjs` and fix your lesson until it reports zero errors. Errors in other lessons are not yours to fix. Then stop and summarize what you wrote and which commands still need `RUN-OUTSIDE`.

## Scratch work
Do all verification work (virtualenvs, `pip install --target`, compiled binaries, test databases, Docker or Compose labs, downloaded packages) in a temporary folder **outside the lesson**, for example one made with `mktemp -d`, and delete it when you finish. Never start a dev server, `astro build`, preview or browser, and never copy the whole site anywhere; RAM and disk are limited. Never create hidden folders (`.verification`, `.scratch`, `.validation`, `.venv` and the like) or install packages inside the lesson folder. The lesson folder holds only the lesson's files: `index.mdx`, its YAML files, and code or data files the lesson itself uses.

## Billing rule
Never use an API key (ANTHROPIC_API_KEY, OPENAI_API_KEY) or any per-token paid API. Codex must stay logged in with ChatGPT. If a usage cap is hit, wait for the reset.
