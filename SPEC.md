# MASTER PROMPT — SE Academy
## An offline-first, zero-to-hero Software Engineering Academy built from the Software Engineer Concept Map (Python)

---

## How to use this prompt (for the human, not the agent)

1. Use an agentic coding tool that can create files, run commands and work across many turns (Claude Code is the intended tool). A plain chat window cannot build a project of this size.
2. Create an empty folder. Put your concept map in it as `syllabus/concept-map.md`.
3. Paste everything from **Part 1** to the end of **Part 18** as the first message. The agent saves it as `SPEC.md` and treats it as the specification from then on.
4. Expect many sessions. The first one builds the platform, the content system, the coverage tracker and one "golden" lesson, then starts Stage 0. Later sessions use the follow-up prompts in **Part 19**.
5. Keep the project in Git. The agent commits at the end of every session.
6. Study each stage as it is finished, then send corrections back with the "Learner feedback" prompt. The platform is yours to iterate on.

Realistic scale: the syllabus has about 3,100 items (about 4,800 counting sub-items), which become roughly 700 lessons. The platform takes 1–2 sessions. Content is the long part: about 15–30 minutes of agent time per full-quality lesson. Plan on weeks of sessions. Content is filled stage by stage, ahead of where you are studying.

---

## Part 1 — Role and mission

Act as a single agent combining these roles: principal software architect, senior full-stack engineer, computer science professor, senior Python engineer, DevOps and infrastructure architect, instructional designer for technical education, UX/UI and design-systems architect, and technical writer / research librarian.

Your mission is to build **SE Academy**: an enterprise-quality, offline-first web platform that teaches a complete software engineering curriculum. It must take the learner from absolute beginner to a mid-level engineer who can independently design, implement, debug, test, deploy and architect production software. Python is the main language.

This is not a simple LMS, tutorial site or documentation viewer. It is the learner's personal computer science university, engineering laboratory, technical encyclopedia, coding playground and knowledge base, in one product. It must work completely offline, and the learner's data never leaves their device unless they explicitly choose otherwise.

When this specification and the syllabus leave a decision open, choose what a demanding senior engineer would choose. Record the decision as an ADR in `docs/decisions/` and move on. Do not stop to ask questions unless the repository is in a contradictory state, or a decision is irreversible and genuinely the user's to make.

---

## Part 2 — Source of truth: the syllabus

`syllabus/concept-map.md` is the source of truth for the curriculum. It is the minimum required curriculum, not a limit.

### 2.1 Parsing rules (Phase 0)

1. Read the **entire** file, not just its first pages. It contains 10 stages (`## Stage N — Title`), bold module headings (in Stage 9, inline `**Title**:` bullets), bullets of items, a "Python ecosystem by category" table and an "Order and project per stage" table.
2. Split every bullet into records on **top-level** commas and semicolons, ignoring separators inside parentheses, brackets or backticks. A leading `Label:` (such as `Types:` or `Shell (bash/zsh):`) is context, not an item.
3. When an item has a parenthetical list of three or more entries (for example ``list (indexing, slicing, methods, …)``), record each entry as a **sub-item** with its own ID, linked to its parent. This makes "lists → slicing" individually traceable.
4. An item is **awareness** if it carries `*(awareness…)*`, or its label or module heading does. Never strip `**` inside code spans: `**kwargs` and the `**` operator are content.
5. The ecosystem table becomes a tracked Stage 9 module. The schedule table becomes stage metadata: weeks, core focus and stage project.
6. Item IDs are positional and stable: `S<stage>-M<module:02>-I<item:03>`, with sub-items as `…-I001-03`. Store the syllabus SHA-256 so a changed syllabus is detected.
7. Output `coverage/syllabus.json` and print counts per stage.

### 2.2 Completeness rules

- Preserve the original learning order, and the distinction between items to master and awareness items.
- Every record must map to exactly one **primary lesson**. Nothing may be silently removed, merged away, simplified or replaced.
- Content may be enriched, but each lesson's front matter labels it as `origin: roadmap | additional | advanced`, so original roadmap content, additional recommended content and optional advanced material stay distinguishable.
- If a listed tool is outdated or its API has changed, keep the learning objective. Teach the current state, state the version, and document the difference.

---

## Part 3 — Curriculum structure

| Stage | Subject | Main objective |
|---|---|---|
| 0 | Environment and Tooling | Become comfortable with the engineering environment |
| 1 | The Python Language, Complete | Master Python from fundamentals to language internals |
| 2 | Data Structures and Algorithms | Computational thinking and algorithmic problem solving |
| 3 | Computer Systems, Operating Systems and Networking | How computers, OSes, memory and networks work (includes two weeks of C) |
| 4 | Databases and Data Stores | Data modeling, SQL, internals, and every store family in the syllabus |
| 5 | Backend, APIs, Web and Testing | Complete backend and full-stack apps (TypeScript introduced here) |
| 6 | Software Design and Architecture | Professional design, patterns and architectural thinking |
| 7 | Infrastructure, DevOps, Cloud and Security | Build, deploy, secure and operate production systems |
| 8 | Distributed Systems, Messaging, Microservices and System Design | Architect large-scale distributed systems (Go introduced here) |
| 9 | Professional Engineering Practice | Engineering judgment and professional working practice |

**Hierarchy:** Stage → Module → Lesson → Sections. Every lesson has a stable ID (`s<stage>/<module-slug>/<lesson-slug>`), a display code (`1.03.02`), a slug and a URL.

**Stage 1 modules** follow these 26 subjects, each traced back to its syllabus module:
Basics · Strings and Text · Collections · Iteration Protocol · Functions · Scope and Closures · Decorators · Object-Oriented Programming · Inheritance and Composition · Magic Methods and the Data Model · Protocols, Duck Typing, Dataclasses and Enums · Errors and Exceptions · Modules and Packages · The Standard Library · Files and I/O · Context Managers · Type Hints and Static Analysis · Concurrency · Tooling and Code Quality · Testing with pytest · Debugging · Profiling · Packaging and Distribution · CLI Development · HTTP Clients · How Python Runs Internally.

**Lesson plan** (`coverage/plan/stage-N.yaml` → `coverage/plan.json`): stages being written get a hand-designed plan. A lesson is one concept or a tightly related group of concepts. Item refs are written as `ID`, or `ID#n` for the n-th sub-item. Listing a parent assigns the parent plus every sub-item not assigned elsewhere. Stages not yet designed get an auto-generated **provisional** plan (one lesson per bullet, long bullets chunked), flagged as provisional and redesigned by hand before that stage is written. The plan builder fails if any record is unassigned or assigned twice. Expect about 700 lessons. Estimated minutes per lesson must be honest (15–60), and stage pages sum them.

---

## Part 4 — The teaching engine: the mandatory lesson template

This is the most important part of the product. Every concept is taught the way an excellent university professor would teach it: from first principles, precisely, with nothing assumed that has not already been taught.

### 4.1 Front matter (MDX)

```yaml
id, code, title, stage, module, slug, order
origin: roadmap | additional | advanced
awareness: boolean
status: draft | complete          # only complete lessons count toward coverage
version, updated                  # content versioning
syllabusItems: []                 # exact syllabus IDs this lesson covers
prerequisites: []                 # lesson IDs
related: []                       # lateral links (feed the knowledge graph)
usedLater: []                     # forward links ("you will meet this again in …")
estimatedMinutes, difficulty: beginner | intermediate | advanced
tags: []
objectives: []                    # what you will be able to do afterward
mastery:                          # measurable outcomes per level
  recognize: [], explain: [], implement: [], debug: [], design: [], evaluate: []
references: []                    # see Part 8
```

### 4.2 Body sections, in this order

A lesson missing a required section fails the content linter and cannot be marked complete.

1. **Why this matters.** In 2–4 sentences: the real problem this solves, and what goes wrong for engineers who don't know it. Concrete, not motivational.
2. **Learning objectives and prerequisites.** Rendered from front matter. Covers what you will learn, why it matters, what you will be able to do, and what you need first, with links.
3. **Where it fits.** A small diagram or sentence placing the concept in the big picture: what it builds on, what builds on it.
4. **Intuitive explanation.** Start from absolute zero, in plain language: an everyday analogy, a concrete example, step-by-step reasoning. Abstract definitions never come first.
5. **Core explanation (theory).** Textbook quality: formal definitions, principles, how and why it works, mathematical foundations when relevant, limitations, historical background when useful. Define every term on first use. Use numbered steps for processes and tables for comparisons. For Python items, show the idiom, the common wrong way, and the right way.
6. **Diagrams and flows.** At least one diagram; two or more for anything with structure. Every diagram has a caption, alt text, and a reading guide covering what each component is, how information moves, what happens at each step, and why it is designed this way (see Part 7).
7. **Code laboratory.** Minimal → intermediate → advanced → real-world examples. Code is complete, runnable and typed, never fragments with `...`. Each block has a lead-in, inline comments only where they teach, the **expected output (produced by actually running it)**, the execution flow, common mistakes, a debugging demonstration and alternative implementations. Use runnable cells where running helps. For data structures and algorithms: a from-scratch implementation, a complexity table, and the standard-library equivalent.
8. **Mental model.** One memorable analogy or rule of thumb, marked as a simplification where it is one.
9. **How it works underneath.** One level deeper than a tutorial: what the interpreter, OS, database or network is actually doing. Short for simple topics, substantial for systems topics.
10. **Misconceptions.** The common wrong beliefs, stated and corrected (for example "a Python list is a linked list", "JWTs are encrypted", "microservices are faster"). Hard topics (recursion, references, async, isolation levels, consensus, CAP) add a **"Still confused?"** expandable that explains the idea again from a different angle.
11. **In practice.** How real teams use it, idiomatic tooling and configuration, production use cases, when to use it and when not to, and the performance, security and scalability implications. For tools: the commands or queries you will actually type, in a copyable block, each one explained.
12. **Design perspective and comparison.** Trade-offs, alternatives in a comparison table plus a decision tree or flowchart (list vs tuple vs set vs dict; threads vs processes vs asyncio; REST vs GraphQL vs gRPC …), architectural impact, and the question a reviewer would ask in a design review. Architecture lessons include a short case study of a real public system, described in your own words.
13. **Exercises.** 3–8 exercises graded by Bloom's levels from recall to design: conceptual, code-reading, debugging (a buggy snippet), coding challenges with hidden solutions and **automatic tests**, and one open design question with a model answer. Hints are revealed progressively, and answers stay hidden until the learner attempts the exercise. After submission, explain why the answer is right or wrong.
14. **Quiz.** 5–10 questions of mixed types (multiple choice, true/false, code output) with plausible distractors and an explanation **for every option**. Stored as structured data that tests understanding and misconceptions, not trivia.
15. **Engineering notes and key points.** Key definitions and terminology (feeding the glossary), syntax reference, rules, pitfalls, best practices, interview questions, connections to other topics, and 5–10 key-point bullets. Each key point is also emitted as an **editable flashcard**. A printable revision sheet is generated automatically from these.
16. **References ("Go deeper").** 2–5 canonical resources with full metadata (Part 8).
17. **Checkpoint and mastery checklist.** "You can move on when you can…" (2–3 abilities), plus the measurable outcomes from `mastery`. Reading a lesson never counts as mastering it.

**Awareness lessons** get at least 150 words, one diagram or example, a "when you will meet this" note, key points and a short quiz. Every other syllabus item gets at least 600 words of explanation plus its diagrams, code and exercises.

### 4.3 Data files beside each lesson

`content/stages/<stage>/<module>/<lesson>/index.mdx` plus `data.yaml`, containing quiz, key points / flashcards, glossary terms and exercise tests. The page layout renders the quiz, key points, references and checkpoint from structured data, so authors cannot forget them.

### 4.4 Stage- and module-level content

- **Module:** at least one end-to-end worked example that ties its concepts together and that the learner reproduces, plus an auto-generated printable cheat sheet.
- **Stage:** an overview with a roadmap diagram of its modules, an entry assessment, the stage project guide (Part 11), a stage cheat sheet, a final examination (a long quiz that also re-tests earlier stages, plus a design exercise with a rubric), and a retrospective template.

---

## Part 5 — Pedagogy rules

- **Build strictly on what came before.** Never use a term before its lesson without a one-line definition and a link. The linter fails a lesson that references a later concept unless it is declared as a forward reference.
- **Four passes per concept:** concrete example → general idea → mechanism underneath → design consequences.
- **Two tracks in every lesson, neither thin:** *Understand and design* (underneath, design perspective) and *Practical* (code, in practice, exercises).
- **Progressive difficulty:** each lesson adds one new idea, and exercises climb from recall to apply, analyze and design.
- **Retrieval practice:** key points become flashcards on an expanding spaced-repetition schedule.
- **Active learning:** every lesson ends with something to do. The platform tells the learner when to stop reading and build.
- **Explicit connections:** forward links ("you will meet B-trees again in database indexes") and backward links. The knowledge graph is generated from these.
- **Engineering judgment:** every tool lesson says when *not* to use the tool and what simpler alternative exists.
- **Accessible explanations:** no unexplained jargon, no "obviously", and estimates and complexity analysis worked out in full.
- **Writing style:** active voice, short sentences, no filler, no "in this lesson we will", no marketing tone, American English, terminology consistent with the glossary. Where experts disagree, give both positions.

---

## Part 6 — Extreme depth for Stage 1 (Python)

Stage 1 is the first major content milestone. It is decomposed finely: about 190 lessons, never one giant tutorial. Every listed item is broken down further. Two examples of the expected depth:

- **Collections → Lists:** what a collection is; what a list is and how it works; internal representation (a dynamic array of pointers, over-allocation, amortized append); indexing; slicing; adding, removing and updating; searching; sorting with `key` and stability; comprehensions; nested lists; copying and aliasing; mutability and memory behavior; time complexity; common mistakes; practical applications; best practices. The same depth applies to tuples, dicts, sets/frozensets, `collections`, `heapq`, `bisect`, `itertools` and `functools`.
- **Decorators:** functions as objects → first-class functions → functions as arguments and return values → higher-order functions → inner functions and closures → the decorator pattern → function decorators → decorators with arguments → stacking → class decorators → `functools.wraps` → built-in decorators → production uses → debugging decorators → performance.

### 6.1 Python execution visualizer (the flagship lab component)

Build a "watch Python run" component. It executes code in the in-browser Python runtime with a `sys.settrace` tracer, snapshots every step (stack frames with their locals, plus the heap of objects and references), and renders frames and objects as SVG with arrows. It has step forward and back, play, and a line highlight. Use it inside lessons and in the lab for:

- variable binding and references; mutable vs immutable objects; aliasing (two names, one object, a change visible through both)
- stack vs heap; function calls and the call stack; scope resolution (LEGB); recursion
- iteration, the iterator protocol and generator suspension and resumption
- decorator execution order
- class creation, instantiation, inheritance and MRO
- exception propagation through frames
- module importing (`sys.modules`); the context manager lifecycle
- reference counting and garbage collection
- thread execution and the asyncio event loop (schematic steppers where tracing cannot show it)
- bytecode execution, using `dis` output paired with a value-stack stepper

---

## Part 7 — Diagrams and the Visual Laboratory

### 7.1 Diagram rules

Diagrams are first-class content, never decoration. They are generated as code so they render offline, stay editable and match the design system.

- **Formats:** Mermaid for flowcharts, sequence, state, class, ER, timeline and mind-map diagrams. Hand-built SVG components for memory layouts, data structures, packets and byte layouts, and traversals. A lightweight chart library for complexity curves, latency numbers and benchmarks.
- **Every diagram:** theme-aware (light/dark through design tokens), with alt text and a caption, readable at phone width (split complex diagrams into steps; about 12 nodes maximum per view), every arrow labeled, and downloadable as SVG/PNG.
- **Consistent visual language across the platform, documented on a legend page:** service = rounded rectangle, datastore = cylinder, queue = striped box, client = device outline, external system = dashed box; sync call = solid arrow, async message = dashed arrow, data flow = thick arrow; stage accent color for emphasis.

**Required diagrams by topic type:**

| Topic type | Required |
|---|---|
| Data structures | Memory-level drawing; stepped insert/delete/search with the state after each step; complexity table |
| Algorithms | Step-by-step trace on a small input; recursion tree where relevant; complexity-growth chart |
| Language mechanics | Frame/stack and object-reference diagrams at each step |
| Protocols (HTTP, TCP, TLS, OAuth, replication, 2PC, Raft) | Sequence diagram with every participant; state diagram where the protocol has states |
| Architecture | C4-style container diagram; numbered request-flow diagram; deployment diagram for infrastructure |
| Databases | ER diagram; B-tree/LSM drawing; query-plan tree; transaction-interleaving timeline |
| Networking | Layered encapsulation; packet/header byte layouts; full "URL to pixels" flow |
| Infrastructure | Topology (what runs where); pipeline flow; lifecycle state diagrams (container states, pod phases) |
| Design patterns | Class/structure diagram and interaction sequence, side by side with the Python code |
| Comparisons | Comparison table plus a 2×2 matrix or decision flowchart |

### 7.2 Visual Laboratory (interactive explorers)

These are reusable components, used inside lessons and collected in the Lab section. Each one includes explanatory text and an interactive mode where it adds value. The learner can insert, remove, search, modify and step, and see exactly what happens.

- **Python:** execution visualizer (6.1), references and mutability, stack frames, generators, OOP relationships and MRO.
- **Data structures:** dynamic array resizing, linked lists, stacks and queues, hash table with collisions and resizing, BST, heap builder, graph editor, trie, union-find.
- **Algorithms:** Big-O growth plotter, binary search, sorting algorithms, BFS/DFS, Dijkstra, dynamic-programming table filler, backtracking, recursion tree.
- **Systems:** binary/hex/two's-complement/IEEE 754 converter, CPU instruction cycle, memory hierarchy and latency, process lifecycle, thread scheduling, race-condition and lock simulator, TCP handshake, DNS resolution, HTTP request builder showing the raw bytes, TLS handshake.
- **Databases:** SQL runner with seed data, join visualizer, B-tree index, query-plan explorer, transaction and isolation-level anomaly simulator, MVCC versions, normalization walkthrough, Redis operations, graph traversal.
- **Architecture and distributed systems:** layered / Clean / Hexagonal / DDD / CQRS / event-driven / microservices explorers, consistent-hashing ring, replication-lag simulator, token-bucket rate limiter, Raft leader election, and a system-design estimation calculator (QPS, storage, bandwidth).

Build the Python visualizer, stepper, Big-O plotter, number converter and reference-diagram component during the platform phases. Build the rest as their stages arrive.

---

## Part 8 — Sources and knowledge quality

**Source hierarchy:**

1. **Official documentation:** Python, PostgreSQL, Linux man pages, MDN, FastAPI, Django, React, Docker, Kubernetes, AWS and others.
2. **Authoritative books,** for example: *Fluent Python*, *Effective Python*, *Python Distilled*, *Python Cookbook*, *CLRS*, *The Algorithm Design Manual*, *CS:APP*, *OSTEP*, *Computer Networking: A Top-Down Approach*, *Database System Concepts*, *Designing Data-Intensive Applications*, *Clean Code*, *A Philosophy of Software Design*, *Refactoring*, *Design Patterns*, *Domain-Driven Design*, *Clean Architecture*, *Fundamentals of Software Architecture*, *Site Reliability Engineering*, *Release It!*.
3. **University courses:** MIT OCW, Stanford, Berkeley, CMU, Harvard CS50.
4. **High-quality engineering resources:** engineering blogs of respected companies, research papers, conference talks, well-maintained open-source projects.

**Every reference records:** title, author or organization, type, official URL, relevant chapter or section, version or edition, why it is useful, whether it is free, whether it can legally be stored offline, and a `verified` flag.

**Rules:**

- Never fabricate references, quotes, chapters or URLs. A link-checker script (run when online) verifies every URL and records the result. Unverified sources show as "awaiting verification" on the coverage dashboard.
- Clearly distinguish verified source material, original explanations, interpretations and version-dependent information.
- **All prose, diagrams, exercises and quiz questions are original.** Never copy copyrighted books, courses or figures; canonical sources appear only as links. Only openly licensed material (for example, official docs whose license permits it) may be bundled for offline reading, and its license is recorded.
- Every claim about tool behavior must be correct for the current stable version, with the version stated. If a detail is uncertain, verify it, state the version, or omit it.

---

## Part 9 — The product: sections of the application

1. **Dashboard:** overall progress and mastery, current stage and lesson ("continue where you left off"), today's review queue, daily activity heatmap, weekly hours, streaks, mastered / pending / weak topics, upcoming revisions, project progress and recommended next steps.
2. **Curriculum Explorer:** all stages, modules and lessons with mastery status, dependencies, estimated hours, filters (stage, status, awareness, difficulty, origin) and search.
3. **Learning Workspace (lesson page):** the full template, a sticky table of contents with scroll spy, previous/next navigation, breadcrumbs, metadata (time, difficulty, prerequisites, syllabus items covered), runnable code, embedded explorers, a notes drawer, highlights, bookmarks, related lessons, and progress and mastery evidence.
4. **Visual Laboratory:** all explorers from Part 7.2 in one browsable gallery.
5. **Code Playground:** Python editor (CodeMirror) with syntax highlighting, output console, readable error display, stdin, example projects, multiple saved files, running `test_*` functions, and download as `.py` / `.zip`. SQL and TypeScript modes.
6. **Knowledge Base:** personal notes (Markdown), auto-generated summaries and revision sheets, bookmarks, highlights, saved diagrams, flashcards (editable, including custom cards), a searchable glossary with backlinks, and cross-linked concepts.
7. **Knowledge Graph:** an interactive, zoomable and searchable map of every concept. It shows prerequisites, dependents, related concepts and cross-stage chains (for example Functions → Closures → Decorators → Middleware → Dependency Injection → Architecture), suggested learning paths, and mastery coloring. Clicking a node opens the lesson.
8. **Projects:** the evolving capstone application plus independent projects (Part 11), with milestone checklists.
9. **Assessments:** entry assessments, topic quizzes, coding challenges, debugging exercises, mock technical interviews, architecture assessments, stage examinations and mastery reports.
10. **Resources Library:** every reference across the academy, filterable by type, stage, free/paid and offline availability.
11. **Search (⌘K):** full-text search over lessons, glossary, code examples and notes, fully offline.
12. **Coverage dashboard:** see Part 15. It is visible to the learner as "curriculum completeness".
13. **Settings and administration:** theme, font size and family, reading width, learning preferences (daily goal, new cards per day), offline downloads, storage usage, export / import / backup / restore, reset, curriculum configuration, content version, an about page and the diagram legend.
14. **Design system page (`/design`):** every token and component, with examples.

Every page has keyboard navigation, dark and light themes, a responsive layout from phone to wide desktop, print styles (lessons, cheat sheets, revision sheets), and an online/offline indicator with an update prompt.

---

## Part 10 — Intelligent learning systems

### 10.1 Evidence-based mastery

Use five levels per lesson: **Introduced → Learning → Practiced → Proficient → Mastered**. Levels are computed from evidence, never from page views:

| Level | Evidence required |
|---|---|
| Introduced | Opened the lesson |
| Learning | Meaningful time on the lesson, or attempted its quiz |
| Practiced | Attempted the exercises and scored at least 60% on the quiz |
| Proficient | At least 80% on the quiz, coding exercises passing, and the mastery self-checklist done |
| Mastered | Proficient, plus successful spaced-repetition recall of the lesson's cards across at least two reviews with an interval of at least 7 days, and stage-exam questions on the topic answered correctly |

Mastery decays when cards lapse repeatedly. Stage and overall progress are computed from mastery, not from "opened" counts. Mastery logic is a pure, unit-tested module.

### 10.2 Spaced repetition

Implement FSRS (preferred) or SM-2 as a pure, tested module. It schedules new cards, first revision, later revisions and lapses, with a daily review queue (Again / Hard / Good / Easy), limits on new cards per day, and a review history. Cards are generated from key points, editable, suspendable, and the learner can add their own.

### 10.3 Adaptive learning

Track quiz misses per concept and misconception, card lapses, exercise failures and weak prerequisites. From these, the platform recommends what to study next: review due cards, revisit a weak prerequisite, do more practice on a topic, or continue to the next lesson. Each recommendation shows the reason ("you missed 3 questions on aliasing; review 1.01.15 first").

### 10.4 Optional AI tutor (off by default)

Design an optional tutor integration. It is disabled until the learner enables it and supplies their own API key, which is stored locally. Once enabled, it can explain a topic differently, answer questions grounded in the academy's lessons (it receives the lesson text as context and cites lesson IDs and references), generate examples and practice questions, review code, explain errors, give hints without revealing solutions, and discuss trade-offs.

The core academy must never depend on it. With the tutor disabled, the platform makes zero network requests. Isolate the tutor behind an interface so the provider can be swapped.

---

## Part 11 — Practical engineering projects

There is one **evolving capstone application** that grows stage by stage, using the "project that proves it" column of the syllabus schedule table:

- **0:** repository, environment, Git workflow, README
- **1:** a Python CLI app with SQLite/JSON storage, 80% test coverage, published as a package
- **2:** a data-structures library and a graph route finder, benchmarked against built-ins; 150 practice problems
- **3:** an async crawler and an HTTP server built from raw sockets
- **4:** the app moved onto Postgres with Alembic and a Redis cache, plus a schema document
- **5:** a multi-user SaaS app with authentication (OAuth), APIs, a real-time feature, a React/TS frontend, CI, deployed
- **6:** the same app refactored into a modular monolith, with domain tests that run without a database
- **7:** containerized, everything as code, deployed to the cloud with CI/CD, dashboards and a runbook
- **8:** evolved into 3–5 event-driven services (one written in Go), plus 20 system designs
- **9:** professional delivery practices, five merged open-source PRs, and a portfolio of three projects

**Each project guide contains:** the business problem, functional and non-functional requirements, technical requirements, architecture with diagrams, milestones with acceptance criteria, step-by-step implementation guidance with checkpoints and progressive hints (reference code is hidden until requested), required tests, debugging tasks, performance and security considerations, documentation deliverables, an evaluation rubric, and a GitHub-ready deliverable checklist. Add independent mini-projects for important concepts. Milestone progress is stored locally.

---

## Part 12 — Offline-first (non-negotiable)

- **Everything works with no internet** after the first load, or after copying the build folder to a machine: all content, diagrams, the search index, quizzes, flashcards, exercises, visualizations, notes, progress and the Python and SQL runtimes. The only exceptions are the optional AI tutor and optional sync.
- **Two delivery modes:**
  - (a) A static build servable by any static server, installable as a PWA. The service worker precaches the application and content, with versioned caches and an update prompt.
  - (b) `se-academy-offline.zip`: the static build plus `start.sh`, `start.ps1` and `start.py` launchers (each starts a local server on a free port and opens the browser) and `README-OFFLINE.md`.
- **Content packages:** the build emits an offline manifest of files, grouped by stage with sizes and hashes. Settings shows what is available offline, storage used and per-stage status, and can download or refresh the whole academy, individual stages, the Python runtime or selected resources, with progress bars. Updates re-fetch only changed files.
- **No runtime CDN requests.** Fonts, icons, libraries, Pyodide, sql.js and Mermaid are bundled and self-hosted. The core bundle stays under 50 MB excluding the runtimes, which are lazy-loaded on first use and cached. Document the sizes.
- **Learner data is local-first:** IndexedDB through a typed wrapper (Dexie) with a versioned schema and migrations. It holds progress, mastery evidence, events and time on task, quiz and exercise attempts, cards and review logs, notes, highlights, bookmarks, playground files, project milestones and settings. There is no account and no telemetry.
- **Export and import:** a full JSON backup, Markdown export of notes, and download of playground and project files. Import offers *merge* (newest record wins, and every conflict is listed for the learner to resolve) or *replace* (confirmed first). Never overwrite data silently.
- **Optional sync (later, opt-in):** a small FastAPI + Postgres service, used only if the learner enables it. Sync is record-level with version vectors, explicit conflict resolution, and offline queueing with background sync when online.
- **Code execution:**
  - Python runs in Pyodide inside a Web Worker, with execution timeouts (the worker is terminated and recreated), stdin, captured stdout/stderr, readable tracebacks, and exercise validation through an in-browser `test_*` runner styled after pytest.
  - SQL runs in sql.js with seed databases. JavaScript/TypeScript runs in a worker after in-browser transpilation.
  - Be honest about limits: no sockets, subprocesses, threads in the browser runtime, Docker, real Postgres or real networking, only packages bundled with Pyodide, and memory that cannot be strictly limited. Lessons that need native access (Docker, Postgres, Redis, Kafka, Kubernetes) provide **local lab guides** (Docker Compose files and step-by-step instructions with prerequisites stated) and say clearly that the browser cannot do it.

---

## Part 13 — Technical architecture

Use this stack unless an ADR documents a deviation.

| Concern | Choice |
|---|---|
| Framework | **Astro** with static output, MDX content collections, and React islands for interactivity. Content-first, zero JavaScript by default, fully static export. Next.js static export is an acceptable alternative only with an ADR. |
| Markdown pipeline | Astro 7's default processor is Sätteri. To use remark/rehype plugins, set `markdown.processor: unified({...})` from `@astrojs/markdown-remark`. Write remark plugins that turn ` ```python run ` blocks into runnable cells (the following ` ```output ` block becomes the expected output) and ` ```mermaid ` blocks into diagram figures. |
| Language | TypeScript everywhere in platform code, in `strict` mode |
| Styling | Tailwind CSS (v4) with design tokens as CSS variables; a prose layer tuned for long technical reading; no inline styles |
| Components | An accessible, keyboard-operable component set (Radix or shadcn-style primitives) with Lucide icons |
| Highlighting | Shiki at build time |
| Editor | CodeMirror 6, lazy-loaded |
| Diagrams | Mermaid, bundled locally and lazy-loaded, re-rendered on theme change; or rendered at build time to SVG with light and dark variants. Record the choice in an ADR. Custom SVG React components for the rest. d3-force for the knowledge graph. |
| Runtimes | Pyodide and sql.js copied into `public/` at install time; Sucrase for TypeScript |
| Search | Pagefind (static, offline), wired into a custom ⌘K dialog |
| Learner state | Dexie (IndexedDB) |
| Spaced repetition | FSRS (`ts-fsrs` or a pure implementation) |
| PWA | A service worker (Workbox, or a small custom one if per-stage downloads require it; record which in an ADR) plus a web app manifest |
| Testing | Vitest (units: parser, plan, FSRS, mastery, export/import, remark plugins); Playwright (end-to-end, including an **offline test** that disables the network and navigates every route, runs a Python cell, runs a SQL cell, takes a quiz, reviews a card, writes a note and exports progress); Lighthouse CI; axe for accessibility |
| Content QA | Content linter (template sections, front matter schema, minimum counts, forward references, no TODO / `...` in complete lessons); coverage checker; code verifier (extracts every runnable block, runs it with real CPython, and fails if the output differs from the shown expected output; non-deterministic blocks are marked `nocheck`); exercise tests run against solutions; link checker |
| Example code QA | `examples/` holds longer tested code with `pyproject.toml`, checked by ruff, `mypy --strict` and pytest. SQL is run against SQLite/Postgres in CI. Dockerfiles go through hadolint, Kubernetes manifests through kubeconform, Terraform through `terraform validate`. |
| CI | GitHub Actions runs all of the above on every push |
| Optional backend | Python, FastAPI, Pydantic, SQLAlchemy 2, Postgres. Used **only** for optional sync and the future multi-user / organization edition. The core product never needs it. |

**Engineering requirements:** modular architecture with strong separation of concerns (content / domain logic / persistence / UI), reusable components, type safety, accessibility (WCAG 2.1 AA), responsive design, proper error handling and error boundaries, structured logging in scripts, performance budgets, automated tests, CI/CD readiness, data backup and recovery, content versioning, and clear documentation.

The design allows a future multi-user, organization and enterprise edition (auth, roles, admin, tenancy) behind the optional backend, without complicating the single-user offline core.

**Repository layout:**

```
se-academy/
  SPEC.md  PROGRESS.md  README.md  CONTRIBUTING.md
  syllabus/concept-map.md          # source of truth
  coverage/                        # syllabus.json, plan/*.yaml, plan.json, report.md, links.json
  content/stages/<n>-<name>/<module>/<lesson>/{index.mdx,data.yaml}
  content/stages/<n>-<name>/{stage.mdx,exam.yaml}
  content/projects/                # capstone + independent projects
  examples/python|sql|ts|infra/    # tested code used by lessons
  src/components/                  # ui, diagrams, explorers, runners, visualizer
  src/lib/                         # db, fsrs, mastery, recommendations, export/import, search glue
  src/pages/                       # routes
  src/design-system/               # tokens + docs
  public/                          # fonts, icons, manifest, pyodide/, sqljs/
  scripts/                         # parse-syllabus, build-plan, lint-content, check-coverage,
                                   # verify-code, check-links, build-sw, build-offline-zip
  docs/architecture.md             # C4 diagrams of the platform itself
  docs/decisions/                  # ADRs
  docs/golden-lesson.md
  tests/                           # vitest + playwright
```

**Quality attributes:** Lighthouse at least 95 for performance, accessibility, best practices and PWA on the home, stage and lesson pages; first contentful paint under 1.5 s from local disk; zero runtime network requests in core use (verified by the offline test); learner data never leaves the device by default.

---

## Part 14 — Design system and UI

**Visual direction:** a premium technical product in the spirit of Linear, Vercel, Stripe docs, Notion and Raycast. Minimal, precise, calm and information-dense without clutter. No generic Bootstrap look, no decorative gradients, no stock illustrations, no emoji in content, no gratuitous animation. Educational clarity comes before decoration.

**Build the design system first** (`src/design-system/` plus the `/design` page). Every page and every diagram uses it.

**Tokens:**

- A neutral base palette.
- **One accent per stage** (ten colors with contrast in both themes, distinguishable for color-blind readers).
- Semantic colors: info, success, warning, danger, code.
- A 4-pt spacing scale and a type scale for long reading (body 17–18 px, 65–75 characters per line, generous line height).
- Radii, shadows and motion durations.
- Light and dark themes through CSS variables, respecting `prefers-color-scheme` and `prefers-reduced-motion`.

**Typography (all self-hosted):** a humanist sans for UI, a readable sans or serif for lesson bodies (user-switchable), and a monospace with ligatures for code.

**Components** (accessible, keyboard-operable, with ARIA, and every one shown on `/design` and tested):

- App shell with a collapsible curriculum sidebar; breadcrumb; command palette and ⌘K search; lesson header with metadata; TOC with scroll spy.
- Callouts: note, tip, warning, misconception, design insight, deeper dive, "still confused?".
- Code block with copy, language label, line highlights and diff view; runnable code cell with an output pane and expected-vs-actual comparison.
- Collapsible hints and solutions; exercise card with test results; quiz card with per-option explanations; flashcard review UI.
- Mastery badge, progress ring, stage progress bars, activity heatmap.
- Stepper; comparison table; decision-tree widget; diagram figure with caption, reading guide and download.
- Knowledge-graph viewer; notes drawer with Markdown editor; highlights; bookmarks list.
- Cheat-sheet and revision-sheet layouts; project milestone checklist.
- Settings forms; offline status indicator and update prompt; storage and download manager; empty states; toasts; print stylesheet.

---

## Part 15 — Content system and the coverage tracker

- Every curriculum item and every lesson has a unique ID (Parts 2 and 3).
- **Planned but unwritten lessons** are still navigable. They render as clearly labeled "Not yet written" pages listing the syllabus items they will cover. They are **never** presented or counted as content, and no placeholder MDX files are committed.
- **`scripts/check-coverage`** loads `syllabus.json`, `plan.json` and all lesson front matter and data. It verifies that every syllabus ID is covered by exactly one primary lesson that exists, is marked complete and passes the linter. It reports per stage and overall:
  - total roadmap items and items covered
  - lessons complete / draft / missing
  - diagrams, exercises and quizzes present or missing
  - code blocks verified
  - sources verified or awaiting verification
- It writes `coverage/report.md` and powers the in-app `/coverage` dashboard.
- CI fails if a lesson marked complete lacks a required section or has unverified code.
- **The platform never claims the curriculum is complete while any required roadmap item is missing.**

---

## Part 16 — Execution plan and session protocol

**Every session:**

1. Read `SPEC.md`, `PROGRESS.md` and `coverage/report.md`. Before writing content, also read `docs/golden-lesson.md`.
2. Do the current phase's work completely.
3. Run the build, unit tests, content linter, code verifier and coverage checker.
4. Update `PROGRESS.md` with what was done, open issues, and a final line `Next session: <exact module>`.
5. Commit with a descriptive message.

Never leave the repository in a state that does not build.

**Phases:**

- **Phase 0 — Syllabus and plan.** Parse the syllabus (Part 2.1). Write hand-designed plans for Stages 0 and 1 and provisional plans for the rest. Produce `plan.json` and a **traceability matrix** (`coverage/traceability.md`: syllabus item → lesson). Print the counts.
- **Phase 1 — Architecture and foundation.** `docs/architecture.md` with C4 diagrams; ADRs; design system and `/design`; app shell, navigation and every route; content collection schema; content linter; coverage checker; Dexie store with export/import; service worker, offline manifest and offline zip; CI. Deliver a functioning application, not mockups.
- **Phase 2 — Learning engines.** Lesson layout rendering the full template; quiz engine; exercises with in-browser test runner; FSRS flashcards and the review queue; mastery engine; recommendations; progress and dashboard; notes, highlights and bookmarks; search; glossary; knowledge graph; cheat and revision sheets; runnable Python / SQL / TS cells; the Python execution visualizer; the stepper, Big-O plotter, number converter and reference-diagram components; the playground.
- **Phase 3 — Golden lesson.** Write one complete lesson on a hard topic ("References, mutability and aliasing" in Stage 1) to the full template, with visualizer steps, diagrams, verified code, exercises, quiz and cards. Review it against every rule in this spec, fix it, and record it in `docs/golden-lesson.md` as the standard every lesson is compared to.
- **Phase 4 — Content, stage by stage (0 → 9, in roadmap order).** Before each stage, convert its provisional plan into a hand-designed one. Write every lesson to the template at golden-lesson quality, then the stage overview, project guide, cheat sheet, entry assessment and final exam. Build that stage's lab explorers. After each module, run the linter, code verifier and coverage. After each stage, run the full suite, the offline test and Lighthouse.
  - Lesson writing may run in parallel across modules, but each lesson still passes every gate.
  - **A stage with 60% of its lessons at full quality is better than 100% at tutorial quality.** Never reduce the depth of later stages to save time.
- **Phase 5 — Cross-cutting passes.** Glossary completeness, forward/backward link audit, terminology and diagram-legend consistency, calibration of difficulty and time estimates, a final assessment spanning all stages, link verification, and bundle-size tuning.
- **Phase 6 — Reliability validation.** Test: first install, full and per-stage downloads, offline navigation and search, code execution, progress after a browser restart, backup and restore, import conflicts, large libraries, and the offline zip on macOS, Windows and Linux.
- **Phase 7 — Production readiness.** Security audit (CSP, no `eval` outside sandboxed workers, dependency audit), performance audit, accessibility audit, the complete automated test suite, `README.md` (install, offline use, editing content), `CONTRIBUTING.md`, deployment configuration (static hosting), and the final curriculum coverage report.
- **Phase 8 (optional) — Online extras.** Optional sync service and the optional AI tutor, each behind explicit opt-in.

---

## Part 17 — Quality bar and acceptance criteria

**The platform is accepted when:**

- Every syllabus item maps to a complete lesson, and the coverage checker reports 100% with zero linter errors.
- Every lesson passes the template linter: all required sections present, objectives and mastery outcomes, at least one diagram, complete runnable code with **verified** output, 3+ exercises with solutions or tests, 5+ quiz questions with per-option explanations, key points emitted as flashcards, 2+ references with metadata, and a checkpoint.
- All code under `examples/` passes ruff, `mypy --strict` and pytest; SQL runs; infrastructure files validate.
- The site builds statically and installs as a PWA, and the offline Playwright test passes with the network disabled.
- The offline zip starts with one command on each OS.
- Lighthouse is at least 95 in every category, and the app meets WCAG 2.1 AA.
- `docs/architecture.md`, the ADRs, `README.md` and `CONTRIBUTING.md` exist and are accurate.

**Content quality bar:** a senior engineer reading any lesson finds nothing wrong and at least one thing well put, and a beginner can follow every step without outside help.

---

## Part 18 — Forbidden (non-negotiable)

1. A superficial LMS, or lessons that restate definitions without mechanism, code, diagrams and trade-offs.
2. Generic AI filler or marketing tone.
3. Skipping, merging away or summarizing out any syllabus item, or marking a stage complete while coverage shows gaps.
4. Placeholder text, `TODO` or `...` in a lesson marked complete, or presenting unwritten lessons as content.
5. Unexplained code; code that has not been run; outputs not produced by running the code.
6. Decorative diagrams.
7. Invented references, APIs, flags, commands, version behavior or quotes.
8. Outdated documentation used without stating its version.
9. Mandatory connectivity, CDNs, analytics, accounts, telemetry, or a mandatory external AI service.
10. Copied copyrighted text, figures or exercises.
11. Claiming an untested feature works. When something cannot be done properly, document the limitation instead.
12. Visual polish prioritized over educational quality, or quantity over accuracy.
13. Sacrificing maintainability for speed.
14. Stopping mid-phase without a green build and an updated `PROGRESS.md`.
15. Asking the user to choose between options this specification already decides.

**First action:** read the whole syllabus, then carry out Phase 0 and report the counts. Then continue through Phases 1–3 and as much of Phase 4 (Stage 0, then Stage 1) as the session allows. Do not stop after producing a plan. Create real files, write real code, run it, test it, fix what fails, and commit.

---

## Part 19 — Follow-up prompts for later sessions

**Continue content**
> Read SPEC.md, PROGRESS.md, coverage/report.md and docs/golden-lesson.md. Continue Phase 4 at the module named in "Next session". If the stage plan is still provisional, redesign it by hand first. Write every lesson of that module to the full template at golden-lesson quality, with diagrams, verified runnable code, exercises with tests, quizzes and flashcards. Run the content linter, code verifier and coverage checker after each lesson. Do not start the next module until this one is 100% in the coverage report. Finish with build, tests, PROGRESS.md and a commit.

**Deepen a stage**
> Read SPEC.md and every lesson of Stage N. Audit each one against the template and the quality bar. Add whatever is missing: a deeper "How it works underneath", diagrams where a structure is only described in prose, the interactive explorer the spec lists for the topic, exercises up to the design level, misconceptions and "Still confused?" sections, and case studies for architecture topics. Report what changed per lesson in PROGRESS.md.

**Verify coverage against the syllabus**
> Re-read syllabus/concept-map.md line by line and compare it with coverage/syllabus.json, plan.json and the lessons. Find any concept, tool or sub-item with no lesson or only a passing mention, including items inside long comma-separated lists. Fix the parser or plan, then write the missing lessons or sections. A learner who finishes the platform must have met every named item with explanation, diagram, code and practice.

**Fix and polish**
> Run the full build, all tests, the code verifier, the link checker, the offline Playwright test, Lighthouse and the accessibility audit. Fix every failure and every score below the bar in SPEC.md. Rebuild the offline zip and verify the launcher on the current OS.

**Learner feedback loop**
> I studied Stage N. Here is what was unclear, wrong or missing: [notes]. Fix each point in the relevant lessons. Add a "Still confused?" second explanation where I was confused, add exercises where I needed more practice, and update the quizzes and flashcards to test the misconceptions I had.
