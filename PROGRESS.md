# Progress

Integrator-owned during the parallel phase; teams log in `docs/progress/<team>.md`.

## Phase 0 — Syllabus and plan (done, earlier session)
Syllabus parsed: 10 stages, 78 syllabus modules, 4,814 records (386 awareness). Plan: 707 lessons
(Stages 0–1 hand-designed, 2–9 provisional).

## Phase 1 — Platform skeleton (foundation, 2026-11-10)

Done and verified (commands run in this session):
- Toolchain: Astro 7.4 static + MDX + React 19 islands + Tailwind 4 (tokens only) + unified()
  markdown with remark plugins (runnable cells, Mermaid, lesson template) + Shiki dual themes.
- Design system: `src/styles/tokens.css` (neutrals, semantic, 10 stage accents tuned for
  contrast and color-vision distinctness — 18 token tests), `/design` page with every token and
  component, `/design/legend`. System font stacks (ADR-0006).
- App shell: top bar (search trigger, offline slot, theme menu with no-flash light/dark/system),
  collapsible sidebar driven by the plan, mobile drawer with focus trap and Escape, breadcrumbs.
- Content system: collections for lessons + quiz/flashcards/exercises/glossary YAML, stage
  overviews, exams, projects; lesson layout (header, metadata, sticky TOC with scroll spy,
  prev/next, mastery/notes/bookmark slots, lesson-end panels); "Not yet written" pages for all
  707 planned lessons.
- MDX library with final contracts (`src/contracts/`) and working minimal implementations:
  Callout, Figure, Mermaid, CodeBlock, RunnableCell (Python via Pyodide, SQL via sql.js, TS via
  Sucrase in a worker — Python run verified in the browser), PyViz (settrace stepper), Explorer
  (registry), Quiz, Exercises (Python tests run in Pyodide), Flashcards, KeyPoints, References,
  Checkpoint, MasteryChecklist, Comparison, DecisionTree, Stepper.
- Extension points: explorer registry, panel surfaces, command registry, build hooks.
- Every SPEC Part 9 route exists (stubs with designed empty states).
- Dexie schema contract (14 tables, versioned) + minimal store (6 tests with fake-indexeddb).
- Scripts: lint-content (17-section template, schemas, plan consistency, minimums, forbidden
  content, forward refs), check-coverage (coverage.json, report.md, traceability.md),
  copy-runtimes, run-hooks; pagefind postbuild hook.
- Docs: `docs/CONTRACTS.md`, `docs/architecture.md`, ADR-0001…0013, `content/README.md`.

Checks at the end of the session: `npm run build` green (829 pages + Pagefind), `astro check`
0 errors / 0 warnings, Vitest 50/50, `lint:content` and `coverage` green on the empty content set,
Playwright foundation suite 9 passed / 1 skipped (desktop + mobile, with `E2E_CHANNEL=chrome`).

Open issues:
- No self-hosted web fonts yet (no @fontsource installed) — integration note.
- Playwright bundled chromium 1254 not installed locally; CI must install it.
- Service worker, manifest, offline zip, CI workflow: offline team.
- Mermaid diagrams render client-side (ADR-0004); text is small for wide diagrams.

Next session: parallel phase — 16 teams per docs/CONTRACTS.md.

## Phase 4 — Integration of parallel teams (2026-11-10)

Merged with `--no-ff`, no conflicts: platform teams (data, runners, review, pyviz, lab-ds, lab-sys,
discover, home, offline), plan-s2..s9, and all content branches (s0-shell, s0-shell-2, s0-tools,
s0-tools-2, s1-basics, s1-strings-iter-scope, s1-collections, s1-functions-decorators, s1-oop,
s1-datamodel-protocols, s1-exceptions-modules, s1-stdlib, s1-iteration, s1-scope, s2-analysis,
s2-linear). `team/pilot-*` left alone (in progress elsewhere).

State: plan 2,234 lessons (was 707), 123 complete lessons, 384/4,814 syllabus items covered (7.9%).
Awareness items 280 (was 386: parser fix, a marker on one sub-item no longer marks the whole item;
unit test in `tests/unit/foundation/syllabus-parser.test.ts`).

Integration-note items applied: package.json scripts (verify:code, build:sw, build:zip, zip, icons,
test:e2e:offline, lighthouse via `npx @lhci/cli@0.16.0`), `verify` now includes verify:code, `engines`,
`.gitignore` additions, `@types/node` (shim deleted), self-hosted fonts (`src/styles/fonts.css`, latin
subsets only), MemoryDiagram labels on reference cells, MasteryChecklist overflow at 390 px,
stage overview and project pages now pass `mdxComponents`.
Not applied (still open): `@lhci/cli` devDependency, CodeMirror editor packages, `@types/sql.js`,
service-worker COOP/COEP headers, Pagefind filters/noise attributes in LessonLayout, MemoryDiagram
row wrapping for very long objects, CONTRACTS.md edits requested by data/discover/review/pyviz.

Fixes found while making it green: lesson links to a non-planned lesson (regex-fundamentals);
verify-code output drift on Python 3.14 (SyntaxWarning lines now shown in four lessons, os-sys-platform
stderr ordering, symtable lists `__annotate__` scopes in legb-scope); e2e tests that hard-coded the old
content set or stale selectors (counts, first search result, stage-0 project route, offline Python cell
output selector, backup export button, two stale `fixme`s now real tests).

Open: offline "core" bundle reports 259.6 MB against the 50 MB budget (build-sw sums all stage
packages; `app` alone is 28.2 MB); `coverage/plan.json` stays gitignored per ADR-0009; content with
incomplete drafts left uncommitted in team worktrees (multiple-inheritance-and-mro, object-creation-hooks,
datetime-and-zoneinfo, processes-and-jobs, late-binding); e2e locally needs a free `E2E_PORT` or the
running preview on 4321 (Astro 7 daemon).

## Merge update (Stage 0 continuation)
Merged python-environments/uv-and-pyproject and learning-habits (reading-docs-and-source,
reading-stack-traces, learning-journal). Lessons written per stage: Stage 0 29/32 (173/189 items),
Stage 1 95/194, Stage 2 7/180, Stages 3-9 none. Fixed an MDX-invalid HTML comment in uv-and-pyproject.
Next: finish remaining Stage 0 lessons (markdown-and-readmes branch pending), then continue Stage 1/2 content.

## Merge update (Stage 1 wave)
Merged 17 Stage 1 lesson branches (pattern-matching, main-guard, functools cache/ordering/dispatch, late-binding,
MRO, ABCs, mixins, composition-vs-inheritance, object-creation-hooks, protocols/dataclasses/options/enums/
descriptors/metaclasses, tracebacks, import-system). Lessons complete: Stage 1 109/194, Stage 2 7/180, Stage 0 29/32.
Checks: lint 0 errors (1 warning: metaclasses awareness flag), coverage ok, verify-code 1607/1607 blocks pass, build ok.
Next: remaining Stage 1 lessons (85), finish Stage 0, then Stage 2 content.

## Merge update (Stage 1 modules/stdlib/files wave)
Merged 14 Stage 1 lesson branches (modules-and-packages: packages, relative-and-absolute-imports, project-layout;
standard-library: datetime-and-zoneinfo, random-secrets-uuid, binary-data-pickle-struct, logging,
subprocess-signal-atexit, networking-modules, text-and-functional-helpers, sqlite3, archives-zipfile-gzip;
files-and-io: opening-files, reading-and-writing). Fixed duplicate_name.py output (warning captured) in archives-zipfile-gzip.
Lessons complete: Stage 0 29/32, Stage 1 120/194, Stage 2 7/180, Stages 3-9 none.
Next: remaining Stage 1 lessons (74), finish Stage 0, then Stage 2 content.

## Merge update (Stage 1 protocols/exceptions/modules/stdlib wave)
Merged 15 Stage 1 lesson branches (metaclasses, tracebacks, import-system, packages, relative-and-absolute-imports,
circular-imports, project-layout, datetime-and-zoneinfo, numbers-math-decimal, random-secrets-uuid, hashing-hashlib-hmac,
binary-data-pickle-struct, logging, subprocess-signal-atexit, networking-modules). verify-code 1805/1805 pass, build ok.
Lessons complete: Stage 0 29/32, Stage 1 124/194, Stage 2 7/180, Stages 3-9 none.
Next: remaining Stage 1 lessons (70), finish Stage 0, then Stage 2 content.

## Merge update (Stage 5 web-backend and pydantic wave)
Merged 12 Stage 5 lesson branches (web-backend: client-server-and-request-lifecycle, wsgi-and-asgi, routing-and-parameters,
handlers-and-middleware, parsing-and-content-types, status-codes-and-headers, stateless-requests-sessions-cookies, cors,
static-files-and-templates, reverse-proxy, twelve-factor-app; pydantic: pydantic-validators). Fixed an unescaped `<Mug>` in
static-files-and-templates (MDX build failure). Lessons complete: Stage 0 29/32, Stage 1 124/194, Stage 2 7/180, Stage 5 9/300
(per coverage report), Stages 3-4 and 6-9 none. verify-code for pydantic lessons needs `pydantic` installed in the interpreter.
Next: remaining Stage 1 lessons, finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 stdlib/files-and-io wave 2)
Merged 9 Stage 1 lesson branches (standard-library: text-and-functional-helpers, sqlite3, archives-zipfile-gzip, typing-module-tour;
files-and-io: opening-files, reading-and-writing, pathlib, file-position-and-buffering, config-formats). Resolved a conflict in
archives-zipfile-gzip (kept revised draft/ready example plus captured duplicate-name warning). verify-code for these lessons
needs `pyyaml` (config-formats) installed in the interpreter. Lessons complete: Stage 0 29/32, Stage 1 127/194, Stage 2 7/180,
Stage 5 9/300, others none. lint 0 errors (1 metaclasses warning), build ok.
Next: remaining Stage 1 lessons (67), finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 pydantic/fastapi wave)
Merged 6 Stage 5 lesson branches (pydantic: pydantic-serialization, strict-mode-and-custom-types, pydantic-settings,
pydantic-performance; fastapi: path-operations, request-models). verify-code passes with pydantic, pydantic-settings and
fastapi installed in the interpreter. Lessons complete: Stage 5 13/300 (per coverage report), Stage 1 and others unchanged
(Stage 0 29/32, Stage 1 127/194, Stage 2 7/180). lint 0 errors (1 metaclasses warning), build ok.
Next: remaining Stage 1 lessons, finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 0 finishing)
Merged 2 Stage 0 lesson branches (python-environments/import-resolution, learning-habits/markdown-and-readmes). Lessons complete:
Stage 0 31/32, Stage 1 127/194, Stage 2 7/180, Stage 5 13/300, others none. lint 0 errors (1 metaclasses warning), build ok.
verify-code failures are only missing interpreter deps (pydantic/fastapi/pyyaml), none in the merged lessons.
Next: last Stage 0 lesson, remaining Stage 1 lessons (67), then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 web-backend, pydantic, fastapi)
Merged 4 Stage 5 lesson branches (web-backend: application-servers, health-checks-and-graceful-shutdown; pydantic: pydantic-models;
fastapi: depends, re-committed from its lesson folder only because its branch history held a .verify folder). Lessons complete:
Stage 0 31/32, Stage 1 127/194, Stage 2 7/180, Stage 5 16/300, others none. lint 0 errors (1 metaclasses warning), build ok.
verify-code passes with fastapi/pydantic installed (only 2 existing config-formats blocks fail).
Next: last Stage 0 lesson, remaining Stage 1 lessons (67), then Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 protocols/files/context-managers/concurrency wave)
Merged 10 Stage 1 lesson branches (protocols-and-data-classes/typed-namedtuple; files-and-io: standard-streams, csv-files, json;
context-managers/contextlib; concurrency: threading, multiprocessing, asyncio-fundamentals, asyncio-coordination,
async-context-managers-and-iterators). Lessons complete: Stage 0 31/32, Stage 1 133/194, Stage 2 7/180, Stage 5 16/300, others none.
lint 0 errors (1 metaclasses warning), verify-code 85/85 blocks pass for the merged lessons, build ok.
Next: last Stage 0 lesson, remaining Stage 1 lessons (61), then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 django and flask wave)
Merged 9 Stage 5 lesson branches (django: django-templates, django-auth, django-middleware-and-signals,
commands-and-static-media, drf-serializers, drf-viewsets-and-routers, drf-auth-permissions-throttling,
drf-pagination-filtering; other-frameworks: flask-in-brief). lint 0 errors (1 metaclasses warning), build ok.
verify-code needs django, djangorestframework, flask, pydantic installed; the django-auth exercises also need
auth_lab.py importable (the runner does not copy sibling helper files). With those present all merged lessons pass.
Lessons complete: Stage 0 31/32, Stage 1 133/194, Stage 2 7/180, Stage 5 20/300, others none (191 complete total).
Next: last Stage 0 lesson, remaining Stage 1 lessons (61), then Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 type-hints/concurrency/tooling/testing wave)
Merged 9 Stage 1 lesson branches (type-hints: overload-cast-type-checking, type-checkers; concurrency: concurrency-and-the-gil,
choosing-a-concurrency-model; tooling: pep8-and-zen, formatters-and-linters, docstring-conventions, pre-commit-and-editorconfig;
testing: why-test). Lessons complete (per coverage report): Stage 0 31/32, Stage 1 137/194, Stage 2 7/180, Stage 5 20/300,
Stages 3-4 and 6-9 none. lint 0 errors (1 metaclasses warning), verify-code 80/80 blocks pass for merged lessons, build ok.
Next: remaining Stage 1 lessons (57), finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 rest-api-design wave)
Merged 15 Stage 5 lesson branches (rest-api-design: resources-and-representations, nesting-vs-flattening,
methods-and-idempotency, status-codes-for-apis, envelopes-and-problem-details, offset-pagination, cursor-pagination,
filtering-sorting-sparse-fields, partial-updates, http-caching-for-apis, rate-limiting, idempotency-keys,
bulk-and-long-running-operations, file-endpoints, openapi-api-first). 14 of them are still `status: draft` awaiting review,
so the coverage report still counts Stage 5 as 21/300 complete (Stage 0 31/32, Stage 1 137/194, Stage 2 7/180).
lint 0 errors (1 metaclasses warning), build ok. verify-code: all rest-api-design blocks pass; the 31 remaining failures
are other lessons that need django, fastapi, flask, pydantic or auth_lab installed.
Next: review and promote the rest-api-design drafts, remaining Stage 1 lessons (57), finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 testing/debugging/profiling/packaging wave)
Merged 15 Stage 1 lesson branches (testing: pytest-fundamentals, pytest-fixtures, parametrize-and-markers, mocking, coverage,
unittest-and-doctest, hypothesis-tox-nox; debugging: pdb-and-breakpoint, vscode-debugger, print-vs-logging, introspection;
profiling: timeit, cprofile, line-and-memory-profiling; packaging: pyproject-and-backends).
Lessons complete: Stage 0 31/32, Stage 1 138/194, Stage 2 7/180, Stage 5 21/300.
lint 0 errors, build ok. verify-code: all new lesson blocks pass; the 33 failures are other lessons needing django, fastapi,
flask, pydantic installed (plus sets-and-frozensets, config-formats).
Next: remaining Stage 1 lessons (56), promote Stage 5 rest-api-design drafts, finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 packaging/cli/iteration/type-hints wave)
Merged 7 Stage 1 lesson branches (packaging: wheels-and-sdists, versioning, publishing; cli: argparse; iteration: lazy-evaluation;
type-hints: callable-and-abstract-collections, generics). lazy-evaluation was brought in by copying only its lesson folder
(branch history held a scratch .validation-site). 5 of the 7 are still `status: draft` awaiting review, so the coverage report
counts: Stage 0 31/32, Stage 1 140/194, Stage 2 7/180, Stage 5 21/300.
lint 0 errors, verify-code 76/76 blocks pass for the merged lessons, build ok.
Next: review and promote Stage 1 and Stage 5 drafts, remaining Stage 1 lessons (54), finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 fastapi, rest-api-design, graphql, email-and-files wave)
Merged 13 Stage 5 lesson branches (fastapi: fastapi-parameters, dependency-scopes-and-overrides; rest-api-design:
api-documentation, versioning, compatibility-and-deprecation, style-guides-and-consistency; graphql: schema-and-types,
queries-and-mutations, fragments-and-subscriptions, resolvers; email-and-files: file-uploads, streaming-large-files,
object-storage-and-presigned-urls). Fixed two MDX build failures (raw `<coroutine ...>` in graphql/resolvers and braces in
SVG text in rest-api-design/api-documentation). lint 0 errors, build ok. verify-code: 2607/2640 blocks pass; the 32 failures
are exercises needing fastapi/pydantic/django/flask installed in the interpreter (ModuleNotFoundError) plus 2 existing
config-formats blocks. Lessons complete: Stage 0 31/32, Stage 1 140/194, Stage 2 7/180, Stage 5 23/300 (201 total).
Next: last Stage 0 lesson, remaining Stage 1 lessons (54), then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 graphql)
Merged 2 Stage 5 lesson branches (graphql: strawberry, n-plus-one-and-dataloader). Lessons complete: Stage 0 31/32, Stage 1 140/194,
Stage 2 7/180, Stage 5 24/300 (frontmatter count), others none. lint 0 errors; verify-code failures are only missing pydantic/django/fastapi
in the interpreter (none in the graphql lessons). npm run build NOT verified this merge: disk full (ENOSPC) during build.
Next: free disk space, re-run npm run build, then remaining Stage 1 lessons, last Stage 0 lesson, Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 fastapi and django wave)
Merged 5 Stage 5 lesson branches (fastapi: routers-and-project-structure, background-tasks-and-lifespan, settings-in-fastapi;
django: urls-and-views, django-admin). No scratch folders or stray files in any branch. lint 0 errors, build ok.
verify-code: 15/20 blocks pass for the merged lessons; the 5 failures are exercises needing django/fastapi installed in the
interpreter (ModuleNotFoundError), not lesson defects. Lessons complete (coverage report): Stage 0 31/32, Stage 1 140/194,
Stage 2 7/180, Stage 5 27/300, others none (205 total).
Next: install django/fastapi/pydantic into the verify interpreter, remaining Stage 1 lessons (54), last Stage 0 lesson,
Stage 2 and the rest of Stage 5.

## Merge update (Stage 1 http-clients/internals wave)
Merged 12 Stage 1 lesson branches (concurrent-futures, entry-points, rich-output, requests-basics, httpx,
sessions-auth-timeouts-retries, http-error-handling, cpython-and-bytecode, reference-counting-and-gc, memory-model,
performance, context-manager-protocol). Lint 0 errors; build ok. Lessons complete: Stage 0 29/32, Stage 1 148/194,
Stage 2 7/180, Stage 5 27/300, Stages 3-4 and 6-9 none.
Next: remaining Stage 1 lessons (46), finish Stage 0, then Stage 2 and the rest of Stage 5.

## Merge update (Stage 5 graphql/grpc/caching/real-time wave)
Merged 12 Stage 5 lesson branches (graphql: relay-pagination, graphql-vs-rest; grpc: services-and-codegen, streaming-rpcs,
deadlines-status-interceptors; email-and-files: images-thumbnails-cdn; application-caching: http-and-response-caching,
function-level-caching, redis-cache-aside, cache-invalidation, cache-stampede; real-time: long-polling-and-sse). Lint 0 errors;
build ok. verify-code: only failure in these lessons is images-thumbnails-cdn needing Pillow (environment, not a lesson defect).
Lessons complete: Stage 0 29/32, Stage 1 148/194, Stage 2 7/180, Stage 5 32/300, others none.
Next: install pillow/django/fastapi/pydantic into the verify interpreter, remaining Stage 1 lessons (46), finish Stage 0,
then Stage 2 and the rest of Stage 5.

## Merge update (Stage 3 number-representation and hardware wave)
Merged 14 Stage 3 lesson branches (number-representation: bits-bytes-words, signed-integers-twos-complement,
overflow-and-fixed-width-types, ieee-754-anatomy, float-special-values-and-rounding, ascii-latin1-code-points,
utf-8-16-32-and-bom, endianness; hardware: von-neumann-architecture, cpu-alu-registers-program-counter, instruction-cycle,
pipelining-and-branch-prediction, clock-speed-cores-hyperthreading, memory-hierarchy-and-latency-numbers). Lint 0 errors.
Fixed a 10 s timeout in the memory-hierarchy optional timing cell (smaller workload). Remaining verify-code failures are
environment only (pydantic/django not installed in the verify interpreter).
Lessons complete: Stage 0 31/32, Stage 1 148/194, Stage 2 7/180, Stage 3 12/206, Stage 5 32/300, others none.
Next: install pillow/django/fastapi/pydantic into the verify interpreter, remaining Stage 1 lessons (46), finish Stage 0,
then Stage 2, the rest of Stage 3 and Stage 5.

## Merge update (Stage 5 grpc/webhooks/real-time/integrations/search wave)
Merged 15 Stage 5 lesson branches (grpc: when-to-use-grpc; webhooks-and-other-styles: outgoing-webhooks, receiving-webhooks;
real-time: websocket-connections-and-rooms, scaling-websockets, presence-and-push; integrations: api-clients, timeouts-and-retries,
circuit-breakers, third-party-rate-limits-and-caching, mocking-external-apis, card-data-pci-reconciliation; search-time-money-locale:
full-text-search, autocomplete-and-faceting; password-security: authentication-vs-authorization). Lint 0 errors; build ok.
Lessons complete: Stage 0 31/32, Stage 1 148/194, Stage 2 7/180, Stage 3 12/206, Stage 5 35/300, others none.
verify-code failures are environment only (httpx/pydantic/django/fastapi missing in the verify interpreter).
Next: install those packages in the verify interpreter, remaining Stage 1 lessons (46), finish Stage 0, then Stage 2, Stage 3, rest of Stage 5.

## Merge update (Stage 1 files-and-io/internals/cli wave)
Merged 3 Stage 1 lesson branches (files-and-io: environment-variables; internals: version-differences; cli: typer-and-click).
Lint 0 errors; build ok (core bundle 50.2 MB, slightly over the 50.0 MB budget warning). verify-code: no failures in these lessons.
Lessons complete: Stage 0 31/32, Stage 1 150/194, Stage 2 7/180, Stage 3 12/206, Stage 5 35/300, others none.
Next: install pydantic/django/fastapi/httpx/pillow in the verify interpreter, remaining Stage 1 lessons (44), finish Stage 0,
then Stage 2, Stage 3, rest of Stage 5; trim core bundle under 50 MB.

## Merge update (Stage 5 input-config-logging pair)
Merged 2 Stage 5 lesson branches (input-config-logging: validate-and-sanitize-input, serialization-and-dtos). Both are still status: draft
in front matter, so coverage counts are unchanged. Lint 0 errors; build ok (core bundle 50.5 MB, over the 50.0 MB budget warning).
verify-code: no failures in these lessons (remaining failures are missing pydantic etc. in the verify interpreter).
Lessons complete: Stage 0 31/32, Stage 1 150/194, Stage 2 7/180, Stage 3 12/206, Stage 5 35/300, others none.
Next: promote the two drafts to complete after review, install pydantic/django/fastapi/httpx in the verify interpreter,
remaining Stage 1 lessons (44), Stage 2, Stage 3, rest of Stage 5; trim core bundle under 50 MB.

## Merge update (Stage 3 batch)
Merged 6 Stage 3 lesson branches (number-representation: positional-number-systems; hardware: cache-lines-locality-misses, buses-and-io-devices;
program-execution: compile-and-link-pipeline, interpreters-and-bytecode-vms; process-memory: reference-counting-gc).
Lint 0 errors (no warnings in these lessons); build ok (core bundle 51.3 MB, over the 50.0 MB budget warning). verify-code: no failures in Stage 3.
Lessons complete: Stage 0 31/32, Stage 1 150/194, Stage 2 7/180, Stage 3 18/206, Stage 5 35/300, others none.
Next: remaining Stage 3 lessons, install pydantic/django/fastapi/httpx in the verify interpreter, remaining Stage 1 lessons (44),
Stage 2, rest of Stage 5; trim core bundle under 50 MB.

## Merge update (Stage 3: virtual-memory-swapping, c-structs)
Merged team/l-s3-virtual-memory-swapping (final revision) and team/l-s3-c-programming-c-structs.
Lint 0 errors; build ok (core bundle 51.6 MB, over the 50.0 MB budget warning). verify-code: no failures in these lessons.
Lessons complete: Stage 0 31/32, Stage 1 150/194, Stage 2 7/180, Stage 3 19/206, Stage 5 35/300, others none.
Next: remaining Stage 3 lessons, install pydantic/django/fastapi/httpx in the verify interpreter, remaining Stage 1 lessons, Stage 2, rest of Stage 5; trim core bundle under 50 MB.

## Merge update (Stage 5 input-config-logging and background-processing)
Merged 13 Stage 5 lesson branches (input-config-logging: environment-config-and-secrets, feature-flags, configuring-logging,
structured-logging, correlation-ids, what-never-to-log, error-tracking-with-sentry; background-processing: task-queues-and-celery,
celery-routing-and-retries, scheduled-jobs, celery-alternatives, job-idempotency-and-dead-letters, long-running-jobs).
Fixed celery-alternatives pickle snippet (class pickling failed under the runner). Lessons complete: Stage 0 31/32, Stage 1 150/194,
Stage 2 7/180, Stage 3 19/206, Stage 5 37/300. lint 0 errors, build ok (core bundle over 50 MB budget warning, non-strict).
Remaining verify-code failures are pre-existing missing-package (pydantic, fastapi, etc.) in other lessons.
Next: remaining Stage 1 lessons, finish Stage 0, then Stage 2 and the rest of Stage 5.

- 2026-11-13 12:04 merged 1 lesson(s): 1-python/type-hints/optional-union-any

- 2026-11-13 12:58 merged 11 lesson(s): 5-backend/sessions/server-side-sessions, 5-backend/password-security/peppers-and-policies, 5-backend/password-security/login-abuse, 5-backend/sessions/cookie-attributes, 5-backend/sessions/session-fixation-and-stores, 5-backend/sessions/csrf-and-samesite, 5-backend/tokens/jwt-anatomy, 5-backend/tokens/jwt-keys-and-attacks, 5-backend/email-and-files/transactional-email, 5-backend/email-and-files/email-deliverability, 5-backend/background-processing/outbox-pattern

- 2026-11-13 13:05 merged 15 lesson(s): 2-dsa/analysis/amortized-analysis, 2-dsa/analysis/time-vs-space, 2-dsa/analysis/measuring-growth-empirically, 2-dsa/arrays-and-strings/string-builders, 2-dsa/linked-lists/doubly-linked-lists, 2-dsa/stacks-and-queues/stacks, 2-dsa/stacks-and-queues/queues, 2-dsa/stacks-and-queues/circular-buffers, 2-dsa/linked-lists/when-linked-lists-win, 2-dsa/stacks-and-queues/deques, 2-dsa/stacks-and-queues/collections-deque-in-depth, 2-dsa/hash-tables/hash-functions, 2-dsa/hash-tables/load-factor-and-resizing, 2-dsa/stacks-and-queues/queue-module, 2-dsa/hash-tables/collisions

- 2026-11-13 13:18 merged 12 lesson(s): 3-systems/virtual-memory/pages-and-page-tables, 3-systems/process-memory/heap-fragmentation, 3-systems/process-memory/generational-gc, 3-systems/virtual-memory/page-faults, 3-systems/c-programming/c-malloc-and-free, 3-systems/c-programming/c-function-pointers, 3-systems/os-foundations/system-calls, 3-systems/c-programming/c-header-files, 3-systems/os-foundations/linux-macos-windows, 3-systems/os-foundations/posix, 3-systems/processes/processes-pid-and-tree, 3-systems/virtual-memory/memory-mapped-files

- 2026-11-13 13:37 merged 7 lesson(s): 3-systems/c-programming/c-control-flow-and-functions, 3-systems/c-programming/hello-c-with-gcc, 3-systems/processes/process-states, 3-systems/processes/zombies-and-orphans, 3-systems/processes/signals, 3-systems/processes/signal-handlers, 3-systems/program-execution/jit-compilation

- 2026-11-13 13:41 merged 15 lesson(s): 2-dsa/hash-tables/cpython-dict-internals, 2-dsa/hash-tables/hashability-contract, 2-dsa/hash-tables/sets-as-hash-tables, 2-dsa/trees/tree-terminology, 2-dsa/trees/binary-trees, 2-dsa/trees/tree-traversals, 2-dsa/trees/binary-search-trees, 2-dsa/trees/balanced-trees, 2-dsa/trees/b-trees, 2-dsa/trees/tries, 2-dsa/heaps/binary-heaps, 2-dsa/heaps/sift-up-and-sift-down, 2-dsa/heaps/heapify, 2-dsa/trees/segment-and-fenwick-trees, 2-dsa/trees/kd-trees-and-quadtrees

- 2026-11-13 18:40 merged 12 lesson(s): 5-backend/password-security/password-reset, 5-backend/tokens/access-and-refresh-tokens, 5-backend/password-security/why-fast-hashes-fail, 5-backend/tokens/jwt-tradeoffs, 5-backend/tokens/opaque-tokens, 5-backend/integrations/payment-flows, 5-backend/css/display-and-positioning, 5-backend/css/flexbox, 5-backend/css/grid, 5-backend/css/units-and-responsive-design, 5-backend/css/cascade-and-inheritance, 5-backend/css/box-model

- 2026-11-13 18:43 merged 10 lesson(s): 3-systems/processes/fork-and-exec, 3-systems/virtual-memory/why-virtual-memory, 3-systems/threads-and-scheduling/time-slices-and-context-switches, 3-systems/threads-and-scheduling/cfs-scheduler, 3-systems/synchronization/race-conditions, 3-systems/synchronization/critical-sections-and-mutexes, 3-systems/synchronization/deadlock-four-conditions, 3-systems/synchronization/deadlock-prevention-and-lock-ordering, 3-systems/threads-and-scheduling/preemptive-vs-cooperative, 3-systems/synchronization/read-write-locks

- 2026-11-13 18:56 merged 13 lesson(s): 2-dsa/heaps/priority-queues, 2-dsa/graphs/graph-fundamentals, 2-dsa/heaps/heapq-as-a-heap, 2-dsa/heaps/queue-priorityqueue, 2-dsa/graphs/cycles-and-dags, 2-dsa/graphs/graph-representations, 2-dsa/searching/binary-search, 2-dsa/graphs/connectivity, 2-dsa/searching/linear-search, 2-dsa/searching/first-and-last-occurrence, 2-dsa/searching/binary-search-on-the-answer, 2-dsa/searching/lower-and-upper-bound, 2-dsa/math-for-algorithms/fast-exponentiation

- 2026-11-13 19:10 merged 13 lesson(s): 5-backend/css/tailwind, 5-backend/tokens/api-keys, 5-backend/oauth-and-oidc/oauth-roles-scopes-consent, 5-backend/oauth-and-oidc/authorization-code-with-pkce, 5-backend/oauth-and-oidc/openid-connect, 5-backend/oauth-and-oidc/social-login-with-authlib, 5-backend/oauth-and-oidc/identity-providers, 5-backend/authorization/ownership-checks-and-acls, 5-backend/authorization/rbac, 5-backend/authorization/abac-and-rebac, 5-backend/authorization/checks-at-the-right-layer, 5-backend/css/scoping-styles, 5-backend/oauth-and-oidc/other-grant-types

- 2026-11-13 19:27 merged 2 lesson(s): 1-python/type-hints/why-type-hints, 1-python/type-hints/typeddict-literal-final

- 2026-11-13 19:31 merged 12 lesson(s): 3-systems/os-foundations/kernel-and-user-space, 3-systems/synchronization/producer-consumer, 3-systems/synchronization/dining-philosophers, 3-systems/async-io/blocking-vs-non-blocking-io, 3-systems/synchronization/readers-writers, 3-systems/synchronization/gil-in-context, 3-systems/async-io/c10k-problem, 3-systems/async-io/io-multiplexing, 3-systems/async-io/the-event-loop, 3-systems/process-memory/memory-segments, 3-systems/process-memory/stack-and-stack-frames, 3-systems/async-io/event-loops-node-and-uvloop

- 2026-11-14 07:19 merged 9 lesson(s): 3-systems/c-programming/c-variables-and-types, 3-systems/c-programming/c-strings, 3-systems/program-execution/static-and-dynamic-linking, 3-systems/process-memory/buffer-overflow-and-use-after-free, 3-systems/process-memory/stack-overflow, 3-systems/process-memory/null-and-dangling-pointers, 3-systems/process-memory/mark-and-sweep-gc, 3-systems/c-programming/c-pointers-and-arrays, 3-systems/c-programming/make

- 2026-11-14 08:00 merged 8 lesson(s): 5-backend/password-security/mfa-and-passkeys, 5-backend/authorization/multi-tenancy-isolation, 5-backend/search-time-money-locale/store-utc, 5-backend/search-time-money-locale/zoneinfo-and-dst, 5-backend/css/selectors-and-specificity, 5-backend/authorization/impersonation-and-audit, 5-backend/search-time-money-locale/iso-8601-and-calendars, 5-backend/css/variables-and-dark-mode

- 2026-11-14 08:06 merged 12 lesson(s): 2-dsa/recursion-and-divide-and-conquer/divide-and-conquer, 2-dsa/recursion-and-divide-and-conquer/recursion-trees, 2-dsa/recursion-and-divide-and-conquer/recursion-to-iteration, 2-dsa/efficient-sorting/merge-sort, 2-dsa/efficient-sorting/quicksort-partitioning, 2-dsa/efficient-sorting/quicksort-pivots-and-worst-case, 2-dsa/elementary-sorting/in-place-vs-not, 2-dsa/recursion-and-divide-and-conquer/tail-recursion, 2-dsa/efficient-sorting/heap-sort, 2-dsa/efficient-sorting/comparison-sort-lower-bound, 2-dsa/efficient-sorting/counting-sort, 2-dsa/elementary-sorting/bubble-sort

- 2026-11-17 14:51 merged 1 lesson(s): 1-python/type-hints/self-newtype-forward-refs

- 2026-11-17 15:01 merged 15 lesson(s): 5-backend/password-security/password-hashing, 5-backend/exports-and-operations/csv-excel-and-streaming, 5-backend/exports-and-operations/metrics-version-maintenance, 5-backend/exports-and-operations/background-reports-and-pdf, 5-backend/exports-and-operations/health-readiness-liveness, 5-backend/html/semantic-html, 5-backend/html/forms-and-inputs, 5-backend/html/aria-and-labels, 5-backend/html/focus-keyboard-contrast, 5-backend/javascript/syntax-let-const, 5-backend/javascript/types-coercion-equality, 5-backend/javascript/scope-hoisting-closures, 5-backend/javascript/this-and-binding, 5-backend/html/meta-tags-and-seo, 5-backend/javascript/functions-and-arrows

- 2026-11-17 15:03 merged 13 lesson(s): 3-systems/threads-and-scheduling/threads-vs-processes, 3-systems/processes/daemons, 3-systems/processes/nice-and-priorities, 3-systems/threads-and-scheduling/thread-stacks, 3-systems/threads-and-scheduling/user-vs-kernel-threads, 3-systems/threads-and-scheduling/thread-pools, 3-systems/synchronization/condition-variables, 3-systems/synchronization/reentrant-locks, 3-systems/synchronization/semaphores, 3-systems/synchronization/spinlocks, 3-systems/synchronization/atomics-and-compare-and-swap, 3-systems/synchronization/livelock-and-starvation, 3-systems/async-io/io-bound-vs-cpu-bound

- 2026-11-17 15:08 merged 1 lesson(s): 3-systems/threads-and-scheduling/green-threads-and-coroutines

- 2026-11-18 11:36 merged 5 lesson(s): 3-systems/async-io/callbacks-promises-coroutines, 3-systems/ipc/pipes, 3-systems/ipc/unix-domain-sockets, 3-systems/ipc/shared-memory, 3-systems/ipc/message-queues

- 2026-11-18 12:07 merged 12 lesson(s): 2-dsa/efficient-sorting/timsort, 2-dsa/efficient-sorting/radix-sort, 2-dsa/efficient-sorting/bucket-sort, 2-dsa/efficient-sorting/sorting-with-keys, 2-dsa/array-patterns/two-pointers, 2-dsa/array-patterns/sliding-window, 2-dsa/array-patterns/prefix-sums-and-difference-arrays, 2-dsa/array-patterns/fast-and-slow-pointers, 2-dsa/array-patterns/monotonic-stack-and-queue, 2-dsa/array-patterns/overlapping-and-merging-intervals, 2-dsa/efficient-sorting/cmp-to-key, 2-dsa/array-patterns/inserting-intervals

- 2026-11-18 12:16 merged 12 lesson(s): 5-backend/search-time-money-locale/representing-money, 5-backend/javascript/prototypes-and-classes, 5-backend/javascript/array-methods, 5-backend/javascript/objects-map-set, 5-backend/javascript/destructuring-spread-templates, 5-backend/javascript/iterators-and-generators, 5-backend/javascript/errors-and-regex, 5-backend/tokens/jwt-claims-and-validation, 5-backend/background-processing/celery-results-and-task-design, 5-backend/javascript/date-and-intl, 5-backend/background-processing/celery-workflows, 5-backend/search-time-money-locale/currencies-and-exchange-rates

- 2026-11-18 12:25 merged 12 lesson(s): 4-databases/relational-foundations/why-databases-and-the-relational-model, 4-databases/relational-foundations/postgres-and-psql, 4-databases/conceptual-modeling/relationships-and-cardinality, 4-databases/conceptual-modeling/er-diagrams-and-model-levels, 4-databases/ddl-and-types/create-alter-drop-table, 4-databases/ddl-and-types/numeric-text-boolean, 4-databases/ddl-and-types/dates-and-times, 4-databases/ddl-and-types/rich-types, 4-databases/keys-and-constraints/primary-keys, 4-databases/keys-and-constraints/column-constraints, 4-databases/conceptual-modeling/entities-and-attributes, 4-databases/ddl-and-types/identity-and-sequences

- 2026-11-19 11:04 merged 11 lesson(s): 2-dsa/elementary-sorting/selection-sort, 2-dsa/elementary-sorting/insertion-sort, 2-dsa/array-patterns/cyclic-sort, 2-dsa/array-patterns/kadanes-algorithm, 2-dsa/array-patterns/boyer-moore-majority-vote, 2-dsa/array-patterns/dutch-national-flag, 2-dsa/array-patterns/reservoir-sampling, 2-dsa/hashing-techniques/frequency-maps, 2-dsa/hashing-techniques/rolling-hash, 2-dsa/hashing-techniques/two-sum-pattern, 2-dsa/hashing-techniques/anagram-grouping

- 2026-11-19 11:06 merged 1 lesson(s): 2-dsa/elementary-sorting/stability

- 2026-11-19 11:17 merged 8 lesson(s): 3-systems/file-systems/file-descriptors, 3-systems/file-systems/open-read-write-close, 3-systems/file-systems/fsync-and-durability, 3-systems/file-systems/permissions-and-ownership, 3-systems/file-systems/buffering, 3-systems/file-systems/journaling, 3-systems/file-systems/mount-points, 3-systems/file-systems/proc-and-sys

- 2026-11-19 11:27 merged 11 lesson(s): 5-backend/search-time-money-locale/gettext-and-locale-formatting, 5-backend/javascript-async-and-dom/promises, 5-backend/search-time-money-locale/unicode-pitfalls-and-rtl, 5-backend/javascript/es-modules, 5-backend/javascript-async-and-dom/fetch-and-json, 5-backend/node-and-packages/node-basics, 5-backend/node-and-packages/semver-and-lockfiles, 5-backend/node-and-packages/package-json-and-managers, 5-backend/node-and-packages/express-as-a-reference, 5-backend/typescript/annotations-and-inference, 5-backend/typescript/interfaces-vs-type-aliases

- 2026-11-19 12:51 merged 6 lesson(s): 4-databases/keys-and-constraints/foreign-keys, 4-databases/reading-and-writing-rows/insert-and-copy, 4-databases/reading-and-writing-rows/null-semantics, 4-databases/reading-and-writing-rows/sorting-limiting-deduplicating, 4-databases/reading-and-writing-rows/select-and-aliases, 4-databases/reading-and-writing-rows/where

- 2026-11-19 13:19 merged 12 lesson(s): 2-dsa/string-algorithms/palindromes, 2-dsa/graphs/implicit-graphs, 2-dsa/string-algorithms/longest-common-prefix, 2-dsa/string-algorithms/kmp, 2-dsa/string-algorithms/string-matching-with-tries, 2-dsa/tree-algorithms/tree-dfs-and-bfs, 2-dsa/tree-algorithms/lowest-common-ancestor, 2-dsa/tree-algorithms/tree-diameter, 2-dsa/tree-algorithms/tree-serialization, 2-dsa/graph-traversal/breadth-first-search, 2-dsa/graph-traversal/depth-first-search, 2-dsa/tree-algorithms/validating-a-bst

- 2026-11-19 13:42 merged 12 lesson(s): 5-backend/typescript/unions-literals-enums, 5-backend/typescript/narrowing-unknown-any, 5-backend/typescript/discriminated-unions-and-never, 5-backend/react/state-and-usestate, 5-backend/react/lists-keys-conditionals, 5-backend/react/lifting-state-and-composition, 5-backend/react/useeffect, 5-backend/react/usememo-and-usecallback, 5-backend/typescript/function-types-and-optional-chaining, 5-backend/react/useref, 5-backend/react/custom-hooks, 5-backend/react/error-boundaries-and-portals

- 2026-11-21 13:32 merged 8 lesson(s): 8-distributed/consistency-and-availability/linearizability, 8-distributed/consistency-and-availability/sequential-and-causal-consistency, 8-distributed/consistency-and-availability/availability-in-nines, 8-distributed/consistency-and-availability/pacelc-latency-vs-consistency, 8-distributed/consistency-and-availability/session-guarantees, 8-distributed/replication/single-leader-sync-vs-async, 8-distributed/replication/failover-and-split-brain, 8-distributed/consistency-and-availability/eventual-consistency

- 2026-11-21 14:17 merged 11 lesson(s): 5-backend/react-applications/tanstack-queries, 5-backend/react-applications/state-management, 5-backend/react-applications/component-libraries, 5-backend/react-applications/suspense-and-lazy-loading, 5-backend/react-applications/accessibility-in-react, 5-backend/react-applications/testing-react, 5-backend/nextjs/app-router, 5-backend/fastapi/fastapi-middleware-and-exception-handlers, 5-backend/fastapi/async-vs-sync-endpoints, 5-backend/fastapi/response-models, 5-backend/fastapi/openapi-generation

- 2026-11-21 14:21 merged 12 lesson(s): 2-dsa/graph-traversal/grid-problems, 2-dsa/graph-traversal/cycle-detection, 2-dsa/graph-traversal/topological-sort, 2-dsa/graph-traversal/connected-and-strongly-connected-components, 2-dsa/shortest-paths-and-spanning-trees/dijkstra, 2-dsa/shortest-paths-and-spanning-trees/bellman-ford, 2-dsa/graph-traversal/bipartite-check, 2-dsa/shortest-paths-and-spanning-trees/bfs-shortest-paths, 2-dsa/shortest-paths-and-spanning-trees/floyd-warshall, 2-dsa/shortest-paths-and-spanning-trees/a-star, 2-dsa/shortest-paths-and-spanning-trees/minimum-spanning-trees, 2-dsa/shortest-paths-and-spanning-trees/union-find-applications

- 2026-11-21 14:29 merged 12 lesson(s): 9-practice/team-git-workflow/feature-branches-and-pull-requests, 9-practice/team-git-workflow/meaningful-commit-history, 9-practice/team-git-workflow/small-pull-requests, 9-practice/team-git-workflow/conventional-commits-in-a-team, 9-practice/team-git-workflow/squash-vs-merge, 9-practice/team-git-workflow/bisect-cherry-pick-reflog, 9-practice/team-git-workflow/branch-protection-and-codeowners, 9-practice/code-review/what-code-review-is-for, 9-practice/code-review/self-review, 9-practice/code-review/pr-descriptions, 9-practice/code-review/reviewing-correctness-and-tests, 9-practice/code-review/reviewing-readability-and-design

- 2026-11-21 15:08 merged 11 lesson(s): 9-practice/code-review/reviewing-security-and-performance, 9-practice/code-review/review-comments-severity-and-tone, 9-practice/code-review/review-checklists, 9-practice/code-review/receiving-review, 9-practice/code-review/review-turnaround, 9-practice/agile-frameworks/why-iterative-delivery, 9-practice/agile-frameworks/scrum-roles-and-sprints, 9-practice/estimation-and-delivery/story-points-and-t-shirt-sizes, 9-practice/estimation-and-delivery/velocity, 9-practice/estimation-and-delivery/roadmaps-vs-backlogs, 9-practice/estimation-and-delivery/working-with-product-and-design · build FAILED

- 2026-11-21 15:10 merged 5 lesson(s): 5-backend/fastapi/security-utilities, 5-backend/react-applications/react-router, 5-backend/react-applications/react-hook-form-and-zod, 5-backend/react-applications/react-performance, 5-backend/fastapi/websocket-endpoints

- 2026-11-21 15:12 merged 1 lesson(s): 5-backend/fastapi/testing-fastapi

- 2026-11-22 12:02 merged 1 lesson(s): 3-systems/process-memory/heap-and-malloc

- 2026-11-22 12:11 merged 5 lesson(s): 5-backend/django/projects-apps-settings, 5-backend/django/django-forms, 5-backend/graphql/graphql-errors-and-security, 5-backend/grpc/protocol-buffers, 5-backend/grpc/protobuf-compatibility

- 2026-11-22 12:12 merged 1 lesson(s): 5-backend/django/orm-and-migrations

- 2026-11-22 12:19 merged 12 lesson(s): 2-dsa/hash-tables/chaining-vs-open-addressing, 2-dsa/specialized-structures/union-find, 2-dsa/specialized-structures/lru-and-lfu-caches, 2-dsa/specialized-structures/bloom-filters, 2-dsa/arrays-and-strings/strings-as-sequences, 2-dsa/graphs/sparse-vs-dense, 2-dsa/specialized-structures/skip-lists, 2-dsa/specialized-structures/consistent-hashing, 2-dsa/dynamic-programming/overlapping-subproblems-and-optimal-substructure, 2-dsa/dynamic-programming/memoization-vs-tabulation, 2-dsa/dynamic-programming/climbing-stairs, 2-dsa/dynamic-programming/house-robber

- 2026-11-22 12:42 merged 2 lesson(s): 5-backend/javascript-async-and-dom/dom-manipulation, 5-backend/javascript-async-and-dom/async-await

- 2026-11-22 12:44 merged 2 lesson(s): 3-systems/process-memory/pointers-and-addresses, 3-systems/process-memory/memory-leaks

- 2026-11-22 13:01 merged 1 lesson(s): 3-systems/c-programming/valgrind-and-sanitizers

- 2026-11-22 13:24 merged 12 lesson(s): 6-design/readable-code/naming, 6-design/readable-code/small-single-purpose-functions, 6-design/readable-code/parameters-and-flag-arguments, 6-design/readable-code/side-effects-and-cqs, 6-design/readable-code/self-documenting-code, 6-design/readable-code/guard-clauses-and-nesting, 6-design/readable-code/code-is-read-more-than-written, 6-design/readable-code/formatting-and-vertical-order, 6-design/readable-code/exceptions-over-error-codes, 6-design/readable-code/handling-absence, 6-design/code-smells/bloaters-size, 6-design/readable-code/immutability-by-default

- 2026-11-22 13:25 merged 12 lesson(s): 2-dsa/specialized-structures/choosing-by-access-pattern, 2-dsa/dynamic-programming/coin-change, 2-dsa/dynamic-programming/grid-paths, 2-dsa/dynamic-programming/longest-common-subsequence, 2-dsa/dynamic-programming/edit-distance, 2-dsa/dynamic-programming/knapsack, 2-dsa/dynamic-programming/longest-increasing-subsequence, 2-dsa/dynamic-programming/partition-problems, 2-dsa/dynamic-programming/dp-on-strings, 2-dsa/dynamic-programming/dp-on-intervals, 2-dsa/dynamic-programming/tree-dp, 2-dsa/dynamic-programming/state-compression

- 2026-11-22 13:56 merged 5 lesson(s): 6-design/code-smells/bloaters-data, 6-design/code-smells/object-orientation-abusers, 6-design/code-smells/data-class-and-anemic-domain-model, 6-design/code-smells/couplers, 6-design/refactoring/refactoring-safely · build FAILED

- 2026-11-22 14:11 merged 11 lesson(s): 3-systems/os-foundations/os-as-resource-manager, 3-systems/processes/exit-codes, 3-systems/ipc/named-pipes, 3-systems/file-systems/inodes-and-directories, 3-systems/ipc/signals-as-ipc, 3-systems/file-systems/hard-and-soft-links, 3-systems/file-systems/disk-usage, 3-systems/linux-administration/users-groups-and-sudo, 3-systems/linux-administration/systemd-units-and-services, 3-systems/linux-administration/systemctl-and-journalctl, 3-systems/linux-administration/distributions-and-package-managers · build FAILED

- 2026-11-22 14:12 merged 12 lesson(s): 2-dsa/greedy-algorithms/greedy-and-exchange-arguments, 2-dsa/greedy-algorithms/interval-scheduling, 2-dsa/greedy-algorithms/when-greedy-fails, 2-dsa/greedy-algorithms/activity-selection, 2-dsa/greedy-algorithms/huffman-coding, 2-dsa/backtracking/subsets, 2-dsa/backtracking/permutations, 2-dsa/backtracking/combinations, 2-dsa/backtracking/pruning, 2-dsa/backtracking/n-queens, 2-dsa/backtracking/sudoku-solver, 2-dsa/backtracking/word-search

- 2026-11-22 14:19 merged 1 lesson(s): 6-design/code-smells/dispensables · build FAILED

- 2026-11-23 19:12 merged 4 lesson(s): 2-dsa/bit-manipulation/twos-complement, 2-dsa/bit-manipulation/and-or-xor-not, 2-dsa/bit-manipulation/shifts, 2-dsa/bit-manipulation/masks

- 2026-11-23 19:15 merged 4 lesson(s): 3-systems/c-programming/c-linked-list-and-hash-table, 3-systems/linux-administration/cron-and-timers, 3-systems/linux-administration/var-log-and-log-rotation, 3-systems/linux-administration/shell-startup-files-on-servers

- 2026-11-23 19:16 merged 2 lesson(s): 2-dsa/bit-manipulation/power-of-two-checks, 2-dsa/bit-manipulation/xor-tricks

- 2026-11-23 19:18 merged 3 lesson(s): 5-backend/javascript-async-and-dom/events-and-delegation, 5-backend/css/transitions-and-animations, 5-backend/javascript-async-and-dom/browser-storage

- 2026-11-23 19:27 merged 4 lesson(s): 2-dsa/math-for-algorithms/primes-and-sieve, 2-dsa/math-for-algorithms/modular-arithmetic, 2-dsa/math-for-algorithms/combinatorics-basics, 2-dsa/math-for-algorithms/gcd-and-lcm · build FAILED

- 2026-11-23 19:29 merged 4 lesson(s): 3-systems/linux-administration/ulimit, 3-systems/linux-administration/swap-configuration, 3-systems/linux-administration/time-locales-hostname, 3-systems/linux-operations/system-monitoring

- 2026-11-23 19:29 merged 1 lesson(s): 5-backend/node-and-packages/es-versions-and-transpilation

- 2026-11-23 19:39 merged 4 lesson(s): 2-dsa/math-for-algorithms/probability-basics, 2-dsa/problem-solving-method/identify-the-pattern, 2-dsa/problem-solving-method/restate-and-examples, 2-dsa/problem-solving-method/brute-force-first

- 2026-11-23 19:56 merged 4 lesson(s): 6-design/code-smells/change-preventers, 6-design/refactoring/extract-inline-and-rename, 6-design/refactoring/function-declaration-and-parameter-object, 6-design/refactoring/combine-functions-and-split-phase · build FAILED

- 2026-11-23 20:10 merged 3 lesson(s): 3-systems/linux-operations/lsof, 3-systems/linux-operations/ssh-keys-and-authorized-keys, 3-systems/linux-operations/ps-pgrep-kill · build FAILED

- 2026-11-23 20:10 merged 4 lesson(s): 2-dsa/problem-solving-method/optimize, 2-dsa/problem-solving-method/test-with-edge-cases, 2-dsa/problem-solving-method/code-it-cleanly, 2-dsa/problem-solving-method/state-the-complexity

- 2026-11-23 20:14 merged 4 lesson(s): 6-design/refactoring/encapsulate-records-and-primitives, 6-design/refactoring/extract-class-and-hide-delegate, 6-design/refactoring/moving-features, 6-design/refactoring/simplifying-conditionals

- 2026-11-24 19:33 merged 6 lesson(s): 2-dsa/bit-manipulation/counting-bits, 2-dsa/bit-manipulation/bitmask-dp, 2-dsa/practice/curated-problem-set, 2-dsa/practice/testing-data-structures, 2-dsa/practice/benchmarking-against-built-ins, 2-dsa/practice/profiling-and-explaining

- 2026-11-24 19:42 merged 5 lesson(s): 5-backend/typescript/generics, 5-backend/typescript/tsconfig-strict-and-declarations, 5-backend/typescript/typed-api-clients, 5-backend/typescript/utility-types, 5-backend/typescript/zod

- 2026-11-24 19:56 merged 6 lesson(s): 3-systems/linux-operations/ssh-config-and-agent, 3-systems/linux-operations/rsync-and-scp, 3-systems/linux-operations/tmux-and-screen, 3-systems/network-models/osi-and-tcp-ip-models, 3-systems/linux-operations/ssh-port-forwarding, 3-systems/linux-operations/host-firewalls

- 2026-11-24 20:03 merged 5 lesson(s): 6-design/refactoring/ide-refactoring-and-boy-scout-rule, 6-design/refactoring/refactoring-vs-rewriting, 6-design/principles/encapsulation-and-information-hiding, 6-design/principles/cohesion-and-kinds-of-coupling, 6-design/principles/coupling-metrics-and-instability

- 2026-11-24 20:04 merged 1 lesson(s): 6-design/principles/separation-of-concerns

- 2026-11-24 20:16 merged 6 lesson(s): 5-backend/react/components-and-jsx, 5-backend/react/rendering-and-reconciliation, 5-backend/react/usecontext-and-usereducer, 5-backend/react-applications/tanstack-mutations, 5-backend/react/props, 5-backend/react/controlled-forms

- 2026-11-24 20:21 merged 6 lesson(s): 3-systems/network-models/encapsulation, 3-systems/network-models/ethernet-and-mac-addresses, 3-systems/network-models/arp, 3-systems/network-models/switches, 3-systems/internet-layer/ip-and-ipv4-addresses, 3-systems/network-models/mtu-and-fragmentation · build FAILED

- 2026-11-29 14:13 merged 27 lesson(s): 3-systems/internet-layer/routing-and-default-gateway, 4-databases/reading-and-writing-rows/update-delete-truncate, 6-design/principles/interface-segregation, 6-design/principles/interfaces-and-composition, 6-design/principles/liskov-substitution, 6-design/refactoring/conditional-to-polymorphism, 6-design/refactoring/refactoring-apis, 6-design/refactoring/refactoring-construction, 6-design/refactoring/refactoring-hierarchies, 6-design/refactoring/replace-inheritance-with-delegation, 6-design/refactoring/special-case-and-assertion, 7-infrastructure/containers/container-lifecycle-commands, 7-infrastructure/containers/containers-vs-vms, 7-infrastructure/containers/docker-networks, 7-infrastructure/containers/docker-run, 7-infrastructure/containers/image-commands, 7-infrastructure/containers/image-layers-and-union-fs, 7-infrastructure/containers/mounts-and-volumes, 7-infrastructure/containers/namespaces-and-cgroups, 7-infrastructure/containers/oci-and-runtimes, 7-infrastructure/containers/ports-and-container-dns, 7-infrastructure/containers/registries-tags-digests, 7-infrastructure/containers/volume-persistence-permissions-backups, 7-infrastructure/dockerfiles/cmd-vs-entrypoint, 7-infrastructure/dockerfiles/env-arg-build-vs-runtime, 7-infrastructure/dockerfiles/first-dockerfile, 7-infrastructure/dockerfiles/user-and-non-root · build FAILED

- 2026-11-30 15:14 merged 1 lesson(s): 3-systems/internet-layer/ipv6-basics · build ok

- 2026-11-30 15:15 merged 3 lesson(s): 6-design/principles/single-responsibility, 6-design/principles/open-closed, 6-design/principles/dependency-inversion

- 2026-11-30 15:47 merged 2 lesson(s): 6-design/principles/least-astonishment-and-explicitness, 6-design/principles/law-of-demeter-and-tell-dont-ask

- 2026-11-30 15:49 merged 1 lesson(s): 3-systems/transport-layer/ports-and-sockets

- 2026-11-30 16:14 merged 1 lesson(s): 3-systems/transport-layer/tcp-connection-lifecycle

- 2026-11-30 16:53 merged 2 lesson(s): 6-design/principles/fail-fast-and-design-by-contract, 6-design/principles/illegal-states-unrepresentable

- 2026-11-30 16:59 merged 1 lesson(s): 5-backend/javascript-async-and-dom/event-loop

- 2026-11-30 17:07 merged 1 lesson(s): 6-design/principles/functional-core-imperative-shell

- 2026-11-30 17:40 merged 3 lesson(s): 3-systems/transport-layer/tcp-reliable-delivery, 3-systems/transport-layer/tcp-flow-control, 3-systems/transport-layer/tcp-congestion-control · build FAILED

- 2026-11-30 17:48 merged 1 lesson(s): 6-design/managing-complexity/complexity-and-strategic-programming · build FAILED

- 2026-11-30 18:07 merged 1 lesson(s): 6-design/managing-complexity/deep-and-shallow-modules

- 2026-11-30 18:08 merged 2 lesson(s): 3-systems/dns/dns-resolution-and-hierarchy, 3-systems/dns/dns-record-types

- 2026-11-30 18:27 merged 3 lesson(s): 6-design/creational-patterns/factory-method, 6-design/managing-complexity/design-it-twice, 6-design/creational-patterns/anatomy-of-a-design-pattern

- 2026-11-30 18:32 merged 3 lesson(s): 3-systems/secure-channels/public-key-and-symmetric-crypto, 3-systems/dns/dns-tools-hosts-and-doh, 3-systems/dns/domain-registration-and-zones

- 2026-11-30 18:54 merged 1 lesson(s): 3-systems/secure-channels/certificates-and-chains-of-trust · build FAILED

- 2026-11-30 19:03 merged 2 lesson(s): 6-design/creational-patterns/abstract-factory, 6-design/creational-patterns/builder · build FAILED

- 2026-11-30 19:12 merged 2 lesson(s): 3-systems/secure-channels/tls-handshake-and-sni, 3-systems/secure-channels/lets-encrypt-and-tls-termination

- 2026-11-30 19:25 merged 1 lesson(s): 6-design/creational-patterns/singleton

- 2026-11-30 19:39 merged 2 lesson(s): 6-design/structural-patterns/bridge, 6-design/structural-patterns/composite

- 2026-11-30 20:04 merged 2 lesson(s): 3-systems/secure-channels/ssh-protocol, 3-systems/http/url-structure-and-encoding

- 2026-11-30 20:11 merged 1 lesson(s): 3-systems/http/http-methods · build FAILED

- 2026-11-30 23:07 merged 1 lesson(s): 6-design/structural-patterns/flyweight

- 2026-11-30 23:13 merged 1 lesson(s): 6-design/behavioral-patterns/command

- 2026-11-30 23:19 merged 1 lesson(s): 3-systems/http/core-headers-and-mime-types

- 2026-11-30 23:35 merged 1 lesson(s): 3-systems/http/request-context-headers

- 2026-11-30 23:46 merged 2 lesson(s): 3-systems/http/http-caching, 3-systems/http/redirects

- 2026-11-30 23:47 merged 4 lesson(s): 7-infrastructure/dockerfiles/layer-ordering-cache, 7-infrastructure/dockerfiles/multi-stage-builds, 7-infrastructure/dockerfiles/copy-add-and-dockerignore, 7-infrastructure/dockerfiles/metadata-instructions

- 2026-11-30 23:48 merged 2 lesson(s): 6-design/behavioral-patterns/observer, 6-design/behavioral-patterns/state

- 2026-11-30 23:50 merged 4 lesson(s): 4-databases/reading-and-writing-rows/built-in-functions, 4-databases/reading-and-writing-rows/returning-and-upsert, 4-databases/joins-and-aggregation/inner-join, 4-databases/reading-and-writing-rows/case-coalesce-nullif

- 2026-12-01 01:14 merged 1 lesson(s): 3-systems/http/same-origin-policy · build FAILED

- 2026-12-01 01:17 merged 4 lesson(s): 7-infrastructure/dockerfiles/base-images, 7-infrastructure/compose/compose-fundamentals, 7-infrastructure/dockerfiles/pinning-and-reproducible-builds, 7-infrastructure/dockerfiles/buildkit-and-build-secrets

- 2026-12-07 13:51 merged 4 lesson(s): 4-databases/joins-and-aggregation/outer-cross-self-joins, 4-databases/joins-and-aggregation/aggregates-and-group-by, 4-databases/joins-and-aggregation/having-and-collecting-aggregates, 4-databases/joins-and-aggregation/set-operations

- 2026-12-07 13:54 merged 4 lesson(s): 7-infrastructure/compose/healthchecks-and-startup-order, 7-infrastructure/compose/networks-profiles-overrides, 7-infrastructure/compose/local-dev-environment, 7-infrastructure/compose/compose-config-and-volumes

- 2026-12-07 14:24 merged 3 lesson(s): 5-backend/nextjs/server-and-client-components, 5-backend/nextjs/rendering-strategies, 5-backend/nextjs/api-routes-and-middleware

- 2026-12-07 14:25 merged 6 lesson(s): 3-systems/internet-layer/nat-and-port-forwarding, 3-systems/internet-layer/icmp-and-ttl, 3-systems/transport-layer/nagle-head-of-line-keep-alive, 3-systems/transport-layer/udp, 3-systems/internet-layer/private-ranges-and-loopback, 3-systems/dns/dns-ttl-caching-propagation

- 2026-12-07 14:26 merged 1 lesson(s): 5-backend/nextjs/nextjs-data-fetching-and-server-actions

- 2026-12-07 14:31 merged 6 lesson(s): 6-design/principles/dependency-direction-and-stable-abstractions, 6-design/principles/dry-and-the-wrong-abstraction, 6-design/managing-complexity/information-leakage, 6-design/principles/kiss-and-yagni, 6-design/principles/idempotency-as-design-property, 6-design/managing-complexity/general-vs-special-purpose-modules

- 2026-12-07 14:53 merged 3 lesson(s): 3-systems/http/http-messages, 3-systems/secure-channels/https, 3-systems/secure-channels/mtls-and-certificate-pinning

- 2026-12-07 14:57 merged 2 lesson(s): 7-infrastructure/container-operations/exit-codes-oom-limits, 7-infrastructure/container-operations/pid1-signals-tini

- 2026-12-07 14:59 merged 4 lesson(s): 4-databases/joins-and-aggregation/subqueries, 4-databases/joins-and-aggregation/ctes, 4-databases/joins-and-aggregation/lateral-joins, 4-databases/joins-and-aggregation/ranking-window-functions

- 2026-12-07 15:00 merged 2 lesson(s): 7-infrastructure/container-operations/entering-and-logs, 7-infrastructure/container-operations/time-zones-and-locales

- 2026-12-07 15:01 merged 3 lesson(s): 6-design/structural-patterns/adapter, 6-design/structural-patterns/decorator-pattern, 6-design/creational-patterns/prototype

- 2026-12-07 15:20 merged 3 lesson(s): 3-systems/http/status-codes-success-and-redirection, 3-systems/http/status-codes-errors, 3-systems/http/safety-and-idempotency · build ok

- 2026-12-07 15:22 merged 4 lesson(s): 5-backend/build-tooling/bundling-tree-shaking-splitting, 5-backend/nextjs/images-fonts-metadata, 5-backend/nextjs/nextjs-env-and-deployment, 5-backend/build-tooling/vite-and-assets

- 2026-12-07 15:37 merged 3 lesson(s): 6-design/structural-patterns/facade, 6-design/structural-patterns/proxy, 6-design/behavioral-patterns/chain-of-responsibility · build ok

- 2026-12-07 15:38 merged 3 lesson(s): 3-systems/http/cors, 3-systems/real-time/long-polling, 3-systems/real-time/server-sent-events

- 2026-12-07 16:06 merged 3 lesson(s): 7-infrastructure/container-operations/hardening-containers, 7-infrastructure/container-operations/alternatives-and-devcontainers, 7-infrastructure/container-operations/secrets-out-of-images · build ok

- 2026-12-07 16:07 merged 2 lesson(s): 3-systems/real-time/websockets, 3-systems/other-protocols/how-email-works

- 2026-12-07 16:09 merged 4 lesson(s): 6-design/behavioral-patterns/visitor, 6-design/behavioral-patterns/functions-in-place-of-patterns, 6-design/behavioral-patterns/template-method, 6-design/behavioral-patterns/patterns-as-over-engineering

- 2026-12-07 16:55 merged 4 lesson(s): 4-databases/joins-and-aggregation/offsets-running-totals-frames, 4-databases/modeling-patterns/trees-in-sql, 4-databases/modeling-patterns/soft-deletes-and-audit-columns, 4-databases/modeling-patterns/polymorphic-associations · build FAILED

- 2026-12-07 16:56 merged 1 lesson(s): 6-design/patterns-beyond-gof/inversion-of-control

- 2026-12-07 16:57 merged 1 lesson(s): 5-backend/frontend-security/same-origin-and-cors

- 2026-12-07 17:40 merged 1 lesson(s): 7-infrastructure/container-operations/image-scanning-and-sboms · build ok

- 2026-12-07 17:41 merged 2 lesson(s): 6-design/patterns-beyond-gof/registry-and-plugins, 6-design/patterns-beyond-gof/pipeline-and-middleware

- 2026-12-07 17:41 merged 2 lesson(s): 4-databases/transactions/vacuum-and-bloat, 4-databases/locking/row-and-table-locks

- 2026-12-07 17:42 merged 1 lesson(s): 7-infrastructure/ci-concepts/caching-and-parallelism

- 2026-12-07 18:32 merged 4 lesson(s): 5-backend/browser-fundamentals/how-browsers-render, 5-backend/build-tooling/source-maps-and-browser-env, 5-backend/build-tooling/eslint-and-prettier, 5-backend/browser-fundamentals/critical-rendering-path · build FAILED

- 2026-12-07 19:11 merged 4 lesson(s): 5-backend/frontend-security/xss, 5-backend/frontend-security/content-security-policy, 5-backend/frontend-security/csrf-and-clickjacking, 5-backend/frontend-security/cookies-and-token-storage

- 2026-12-07 19:11 merged 1 lesson(s): 3-systems/other-protocols/mqtt-and-grpc

- 2026-12-07 20:06 merged 1 lesson(s): 7-infrastructure/github-actions/matrix-and-service-containers · build ok

- 2026-12-07 20:19 merged 2 lesson(s): 5-backend/testing-strategy/when-mocking-hurts, 5-backend/testing-strategy/time-randomness-edge-cases · build ok

- 2026-12-07 20:31 merged 2 lesson(s): 4-databases/indexing/explain-and-explain-analyze, 4-databases/indexing/btree-indexes · build ok

- 2026-12-07 20:32 merged 5 lesson(s): 3-systems/network-infrastructure/load-balancers, 3-systems/network-infrastructure/cdns-and-anycast, 3-systems/network-tools/curl-and-wget, 3-systems/network-infrastructure/network-firewalls, 3-systems/network-infrastructure/api-gateways-preview

- 2026-12-07 20:33 merged 4 lesson(s): 6-design/patterns-beyond-gof/repository, 6-design/patterns-beyond-gof/unit-of-work-and-identity-map, 6-design/patterns-beyond-gof/service-layer, 6-design/patterns-beyond-gof/lazy-initialization-and-object-pool

- 2026-12-07 20:43 merged 3 lesson(s): 3-systems/network-tools/ping-traceroute-mtr, 3-systems/network-tools/dig-and-nslookup, 3-systems/network-tools/ss-netstat-and-netcat

- 2026-12-07 20:55 merged 5 lesson(s): 6-design/patterns-beyond-gof/resilience-patterns, 6-design/patterns-beyond-gof/event-aggregator, 6-design/patterns-beyond-gof/saga-and-outbox-preview, 6-design/anti-patterns/spaghetti-code-and-big-ball-of-mud, 6-design/anti-patterns/accidental-complexity

- 2026-12-07 20:59 merged 4 lesson(s): 7-infrastructure/github-actions/variables-secrets-environments, 7-infrastructure/github-actions/permissions-and-oidc, 7-infrastructure/github-actions/building-images-in-ci, 7-infrastructure/github-actions/reusable-workflows-and-concurrency

- 2026-12-07 21:18 merged 4 lesson(s): 5-backend/integration-testing/real-database-tests, 5-backend/integration-testing/testcontainers-and-compose, 5-backend/testing-strategy/naming-organization-isolation, 5-backend/testing-strategy/flaky-tests

- 2026-12-07 21:39 merged 2 lesson(s): 6-design/anti-patterns/neglect-anti-patterns, 6-design/anti-patterns/golden-hammer-and-cargo-cult · build ok

- 2026-12-07 23:16 merged 5 lesson(s): 3-systems/network-tools/tcpdump-and-wireshark, 3-systems/http/content-negotiation, 3-systems/network-tools/devtools-and-api-clients, 3-systems/socket-programming/udp-sockets, 3-systems/socket-programming/threaded-server · build FAILED

- 2026-12-08 01:45 merged 3 lesson(s): 4-databases/modeling-patterns/temporal-and-history-tables, 4-databases/modeling-patterns/multi-tenancy, 4-databases/normalization/functional-dependencies

- 2026-12-08 01:48 merged 6 lesson(s): 5-backend/browser-fundamentals/core-web-vitals, 5-backend/browser-fundamentals/lazy-loading-and-browser-caching, 5-backend/frontend-security/dependency-vulnerabilities, 5-backend/testing-strategy/kinds-of-tests, 5-backend/testing-strategy/pytest-fixtures-and-factories, 5-backend/testing-strategy/pyramid-and-trophy

- 2026-12-08 01:50 merged 1 lesson(s): 5-backend/browser-fundamentals/devtools

- 2026-12-08 01:57 merged 9 lesson(s): 7-infrastructure/ci-concepts/pipelines-as-code, 7-infrastructure/ci-concepts/environments-approvals-secrets, 7-infrastructure/ci-concepts/reproducible-fast-reliable-pipelines, 7-infrastructure/ci-concepts/branching-strategies, 7-infrastructure/container-operations/testcontainers, 7-infrastructure/ci-concepts/protection-release-branches-hotfixes, 7-infrastructure/github-actions/first-workflow, 7-infrastructure/github-actions/python-ci-with-marketplace-actions, 7-infrastructure/github-actions/triggers

- 2026-12-08 02:01 merged 4 lesson(s): 4-databases/normalization/first-second-third-normal-form, 4-databases/normalization/bcnf, 4-databases/normalization/denormalization, 4-databases/normalization/star-and-snowflake

- 2026-12-08 02:08 merged 1 lesson(s): 3-systems/socket-programming/selectors-server

- 2026-12-08 02:26 merged 3 lesson(s): 6-design/anti-patterns/hidden-global-state-and-service-locators, 6-design/anti-patterns/premature-optimization-and-abstraction, 6-design/anti-patterns/circular-dependencies

- 2026-12-08 03:09 merged 4 lesson(s): 4-databases/transactions/acid, 4-databases/transactions/begin-commit-rollback-savepoints, 4-databases/transactions/read-uncommitted-and-read-committed, 4-databases/transactions/repeatable-read · build ok

- 2026-12-08 03:38 merged 7 lesson(s): 7-infrastructure/quality-gates/security-and-license-scanning, 7-infrastructure/releases/versioning-tags-releases, 7-infrastructure/github-actions/artifacts-reports-badges, 7-infrastructure/github-actions/other-ci-systems, 7-infrastructure/releases/changelogs-and-release-notes, 7-infrastructure/releases/build-once-deploy-many, 7-infrastructure/releases/versioning-apis-and-images · build ok

- 2026-12-08 03:39 merged 5 lesson(s): 3-systems/http/cookies, 3-systems/http/http-versions, 3-systems/socket-programming/tcp-client-and-server, 3-systems/http/compression-and-chunked-transfer, 3-systems/network-tools/openssl-s-client

- 2026-12-08 03:39 merged 2 lesson(s): 4-databases/transactions/serializable-and-write-skew, 4-databases/transactions/mvcc

- 2026-12-08 04:07 merged 6 lesson(s): 5-backend/testing-strategy/parametrization-markers-plugins, 5-backend/testing-strategy/test-doubles, 5-backend/integration-testing/api-integration-tests, 5-backend/integration-testing/factories-and-test-data, 5-backend/integration-testing/testing-celery-and-redis, 5-backend/integration-testing/snapshot-tests · build ok

- 2026-12-08 04:09 merged 5 lesson(s): 6-design/anti-patterns/leaky-abstractions-and-framework-coupling, 6-design/error-handling-design/exceptions-vs-result-types, 6-design/error-handling-design/exception-hierarchies-per-layer, 6-design/error-handling-design/translating-exceptions-and-error-boundaries, 6-design/anti-patterns/over-mocking

- 2026-12-08 04:32 merged 1 lesson(s): 7-infrastructure/quality-gates/ci-quality-gates · build ok

- 2026-12-08 06:04 merged 1 lesson(s): 6-design/error-handling-design/user-facing-errors-and-logging · build FAILED

- 2026-12-08 06:50 merged 6 lesson(s): 3-systems/socket-programming/asyncio-streams-server, 3-systems/socket-programming/http-server-by-hand, 3-systems/the-full-story/what-happens-when-you-press-enter, 3-systems/the-full-story/from-keyboard-to-pixels, 3-systems/socket-programming/http-server-module, 3-systems/socket-programming/urllib-and-httpx · build FAILED

- 2026-12-08 06:54 merged 4 lesson(s): 4-databases/locking/for-update-skip-locked-advisory, 4-databases/locking/deadlocks, 4-databases/locking/optimistic-locking, 4-databases/locking/long-transactions

- 2026-12-14 17:48 merged 5 lesson(s): 6-design/behavioral-patterns/iterator-pattern, 6-design/behavioral-patterns/mediator, 6-design/behavioral-patterns/strategy, 6-design/patterns-beyond-gof/dependency-injection, 6-design/patterns-beyond-gof/di-containers

- 2026-12-14 17:49 merged 1 lesson(s): 6-design/behavioral-patterns/memento
