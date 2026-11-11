from pathlib import Path

root = Path(__file__).resolve().parent.parent

def code(name: str, run: bool = False) -> str:
    text = (root / name).read_text()
    return f'```python{" run" if run else ""} title="{name}"\n{text}```\n'

parts = [r'''---
id: s5/fastapi/settings-in-fastapi
code: "5.03.11"
title: "Wiring pydantic-settings into a FastAPI app"
description: "Build a validated settings dependency, load it before serving requests, and replace it safely in tests."
stage: 5
module: fastapi
slug: settings-in-fastapi
order: 11
origin: roadmap
awareness: false
status: draft
version: "1.0.0"
updated: 2026-11-11
syllabusItems: [S5-M03-I015]
prerequisites: [s5/fastapi/routers-and-project-structure, s5/pydantic/pydantic-settings]
related: [s5/fastapi/depends, s5/fastapi/background-tasks-and-lifespan, s5/fastapi/openapi-generation]
usedLater: [s5/fastapi/async-vs-sync-endpoints]
forwardRefs: []
estimatedMinutes: 25
difficulty: intermediate
tags: [fastapi, pydantic-settings, configuration, dependencies, testing]
objectives:
  - "Declare typed application settings with a required secret and constrained defaults."
  - "Inject a cached settings provider into an endpoint without constructing settings in the handler."
  - "Validate settings during startup and distinguish startup calls from request dependencies."
  - "Override a settings dependency in a test and restore the original behavior afterward."
mastery:
  recognize:
    - "Identify the model, provider, dependency declaration, and consumer in a FastAPI app."
  explain:
    - "Explain why request dependency caching and lru_cache have different lifetimes."
  implement:
    - "Wire Settings, get_settings, Depends, and lifespan into a working endpoint."
  debug:
    - "Diagnose an unchanged setting by checking source priority, construction time, and cache state."
  design:
    - "Choose a settings owner and a startup validation policy for a service with multiple workers."
  evaluate:
    - "Review a test for environment isolation, override cleanup, and accidental secret exposure."
references:
  - title: "Settings and Environment Variables"
    author: FastAPI contributors
    type: docs
    url: https://fastapi.tiangolo.com/advanced/settings/#settings-in-a-dependency
    section: "Settings in a dependency; Creating the Settings only once with lru_cache"
    version: "Rolling documentation; examples checked with FastAPI 0.136.3"
    why: "Shows the settings-provider pattern and how routes receive its result."
    free: true
    offline: true
    license: MIT
    verified: true
    verifiedAt: "2026-11-11"
  - title: "Settings Management"
    author: Pydantic contributors
    type: docs
    url: https://docs.pydantic.dev/latest/concepts/pydantic_settings/#field-value-priority
    section: "Field value priority; Dotenv (.env) support"
    version: "Rolling documentation; examples checked with pydantic-settings 2.16.2 and Pydantic 2.13.4"
    why: "Explains source precedence and why an environment value can override a local file."
    free: true
    offline: true
    license: MIT
    verified: true
    verifiedAt: "2026-11-11"
  - title: "Testing Dependencies with Overrides"
    author: FastAPI contributors
    type: docs
    url: https://fastapi.tiangolo.com/advanced/testing-dependencies/#use-the-app-dependency-overrides-attribute
    section: "Use the app.dependency_overrides attribute"
    version: "Rolling documentation; examples checked with FastAPI 0.136.3"
    why: "Defines the original-function to replacement-function mapping used by request tests."
    free: true
    offline: true
    license: MIT
    verified: true
    verifiedAt: "2026-11-11"
  - title: "functools — Higher-order functions and operations on callable objects"
    author: Python Software Foundation
    type: docs
    url: https://docs.python.org/3.13/library/functools.html#functools.lru_cache
    section: "functools.lru_cache"
    version: "Python 3.13"
    why: "Documents cache inspection, clearing, retained references, and concurrent first calls."
    free: true
    offline: true
    license: PSF License
    verified: true
    verifiedAt: "2026-11-11"
---

## Why this matters

Your catalog API should return at most 20 items per page, but a deployment sets its limit to the text `"many"`. Reading that value inside a route makes a user discover the mistake through a failed request. A validated settings dependency catches bad configuration early and gives every route a consistent value that tests can replace.

## Where it fits

[Project structure](/learn/5-backend/fastapi/routers-and-project-structure/) explains how to split routers and modules. [Pydantic settings](/learn/5-backend/pydantic/pydantic-settings/) explains how configuration becomes a typed object. Here you connect that object to FastAPI's dependency system: FastAPI calls a provider function and passes its result into your handler.

The previous lesson covered [generated OpenAPI documentation](/learn/5-backend/fastapi/openapi-generation/), the machine-readable description of an API. The next lesson covers [synchronous and asynchronous endpoints](/learn/5-backend/fastapi/async-vs-sync-endpoints/): how handlers run while other requests are waiting. This lesson's settings are shared by handlers within one Python process.

## Intuitive explanation

Imagine a restaurant's opening checklist. Before opening, the manager checks the day's maximum group size and gives staff the approved sheet. Each server reads that sheet instead of phoning the manager for every table.

The source values are the manager's inputs. `Settings()` checks them and produces the approved sheet. `get_settings()` hands out the sheet. A **cache** keeps a computed result so later calls can reuse it. FastAPI's `Depends` connects the server to the person handing out the sheet.

For our catalog, an environment value `ACADEMY_PAGE_SIZE=12` becomes the integer `12`. If the source says `0`, validation rejects it because our allowed range starts at one. Changing the source after the sheet was issued does not rewrite the existing sheet. The laboratory makes each step observable.

## Core explanation

### Separate construction from consumption

A **settings model** declares configuration fields, their types, defaults, and constraints. A **provider** is the function that supplies the settings object. **Dependency injection** means the caller supplies a needed value instead of the consumer constructing it internally.

Use four pieces:

1. Define `Settings` in `config.py`. With Pydantic 2, import `BaseSettings` from `pydantic_settings`.
2. Define a no-argument `get_settings()` provider that returns `Settings()`.
3. Decorate that provider with `@lru_cache(maxsize=1)` to retain its result across calls.
4. Declare `Annotated[Settings, Depends(get_settings)]` on the route parameter. `Annotated` attaches FastAPI's dependency instruction to the Python type.

Pass the function to `Depends` without calling it. `Depends(get_settings)` lets FastAPI decide when to invoke it. `get_settings()` is an ordinary Python call that runs immediately wherever it appears. The [FastAPI settings guide](https://fastapi.tiangolo.com/advanced/settings/#settings-in-a-dependency) demonstrates this provider pattern.

| Goal | Common wrong way | Working approach |
|---|---|---|
| Supply route settings | Call `Settings()` inside each handler | Receive a dependency parameter |
| Register the provider | Pass `get_settings()` to `Depends` | Pass `get_settings` itself |
| Replace settings in tests | Reassign an unrelated global variable | Override the registered provider function |
| Detect missing configuration early | Wait for the first request | Call the provider during startup |

### Choose when construction happens

Without an explicit startup call, the provider is **lazy**: it constructs settings only when first called. FastAPI's **lifespan** is the startup/shutdown context surrounding request handling. Code before its `yield` runs during startup. Calling the provider there validates configuration before requests arrive and fills the cache.

A missing required field raises `ValidationError`. In this example, that prevents startup. This is a server configuration problem; it is not invalid client input that should become a request-validation response.

### Sources and ownership

An **environment variable** is a named string available to a process. A **dotenv file**, commonly `.env`, stores local configuration as `NAME=value` lines. The `ACADEMY_` prefix keeps this app's environment names recognizable.

With the normal sources used here, precedence is explicit constructor arguments, environment variables, dotenv values, configured secret files, then field defaults. Higher-priority values win. Command-line parsing and custom sources can change this list; neither is enabled here. See [Pydantic's source priority](https://docs.pydantic.dev/latest/concepts/pydantic_settings/#field-value-priority).

`env_file=".env"` uses the current working directory, not automatically the directory containing `config.py`. `_env_file=None` disables dotenv loading for a particular construction; it does not disable environment variables. A dedicated dotenv file also avoids unexpected extra keys: unknown dotenv entries are rejected by default.

Our model uses `frozen=True` to prevent ordinary field reassignment. This is not recursive freezing of nested lists or dictionaries. Keep shared configuration read-only in application code.

## Diagrams and flows

<Figure caption="Application structure: one settings boundary inside one worker" alt="A client calls the FastAPI route inside one Python worker. The route obtains settings through a cached provider, which constructs a validated settings object from external configuration.">

```mermaid alt="Client, route, provider, and settings model with configuration outside the worker."
flowchart TB
  C["HTTP client"] -->|GET /info| R
  E["Environment and .env"] ==>|input values| S
  subgraph W["One Python worker process"]
    R(["FastAPI route"]) -->|Depends asks for value| P(["get_settings cache"])
    P -->|constructs on miss| S["Validated Settings"]
    S -->|returned object| P
    P -->|supplies settings| R
  end
  R -->|public response| C
```

<Fragment slot="guide">
Read from the client down to the provider: the worker boundary shows what shares memory, and the source arrow is followed only when construction occurs.
</Fragment>
</Figure>

<Figure caption="Numbered startup and request flow after the cache is warmed" alt="Startup calls the provider, which constructs settings. A later request asks FastAPI to resolve the same provider, receives its cached settings, and returns only public fields.">

```mermaid alt="Sequence of startup construction followed by a request using the cached settings."
sequenceDiagram
  participant L as Lifespan
  participant P as Provider
  participant S as Settings
  participant C as Client
  participant A as FastAPI route
  L->>P: 1. get_settings()
  P->>S: 2. Read sources and validate
  S-->>P: 3. Valid object to cache
  P-->>L: 4. Startup may finish
  C->>A: 5. GET /info
  A->>P: 6. Resolve Depends
  P-->>A: 7. Cached object
  A-->>C: 8. Public fields only
```

<Fragment slot="guide">
Read downward in time: startup owns the first validation, while later requests cross the same provider boundary without rebuilding the object.
</Fragment>
</Figure>

If step 2 fails, step 4 never completes successfully. With several worker processes, each has its own copy of this sequence and its own cache.

## Code laboratory

These outputs were produced on **CPython 3.13.1**, **FastAPI 0.136.3**, **Pydantic 2.13.4**, **pydantic-settings 2.16.2**, and **HTTPX 0.28.1**. HTTPX supplies the HTTP client used by FastAPI's `TestClient`. The cache cell runs in the browser; the framework examples run locally with these packages installed.

Save the named files in one directory. From that directory, create and activate a virtual environment, then install the checked versions. These commands work in macOS zsh; installation output varies.

```bash title="Local setup"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install "fastapi==0.136.3" "pydantic==2.13.4" "pydantic-settings==2.16.2" "httpx==0.28.1"
```

### Minimal: turn source text into a checked value

Run `python settings_demo.py`. `patch.dict` temporarily replaces the environment and restores it afterward, so your shell's settings cannot change this experiment.

''', code('settings_demo.py'), r'''
```output
12 int
page_size greater_than_equal
```

**Execution flow.** The first construction converts `"12"` to an integer. The second rejects zero. We print the field name and error category, leaving input values out of the diagnostic.

### Intermediate: reproduce a stale cache

Predict the second printed value before running this cell. The dictionary stands in for a changing source; it is not a replacement for Pydantic validation.

''', code('cache_demo.py', True), r'''
```output
10
10
hits 1 misses 1
25
```

**Debugging demonstration.** A cache hit returns a saved result; a miss executes the function body. The second call never reads `source`. First inspect `cache_info()`, then clear the cache in a controlled test, then call again. If a real setting still looks wrong after reconstruction, check its environment prefix, dotenv location, and source priority.

### Advanced: wire the provider into FastAPI

Save both files below. `api_token` has no default, so it is required. `SecretStr` masks its usual text representation; it does not encrypt the value. The `/info` route exposes an explicit public model instead of returning the complete configuration.

''', code('config.py'), '\n', code('app.py'), r'''
**Execution flow.** Importing these modules defines the model, provider, and route without reading settings. Startup calls `get_settings()`. Requests then receive its cached result through `Depends`. Run the next example to exercise both files; they deliberately print nothing when imported.

**Common mistake.** Putting `settings = Settings()` at module level reads configuration during import. That makes importing a route depend on deployment secrets and gives tests less control over construction time.

### Real world: verify precedence, overrides, and startup failure

Save `check_app.py` beside the previous files and run `python check_app.py`. `TestClient` sends requests directly to the application in the same process; this check does not need a listening network port. Using it as a context manager also runs lifespan startup and shutdown.

<Callout type="deeper" title="Complete integration check">
''', code('check_app.py'), r'''
</Callout>

```output
priority: file=7 environment=9 explicit=4
200 {'service_name': 'Catalog', 'page_size': 9}
200 {'service_name': 'Test catalog', 'page_size': 3}
override removed; original settings restored
startup rejected missing api_token
```

**What the checks establish.** A temporary directory isolates the dotenv file. The test supplies all fields explicitly in its replacement object, disables dotenv for that object, and replaces the registered function in `app.dependency_overrides`. It removes the override in `finally`, even if an assertion fails. The [override contract](https://fastapi.tiangolo.com/advanced/testing-dependencies/#use-the-app-dependency-overrides-attribute) maps functions to functions, not names to values.

Notice that `get_settings().page_size` remains nine while the route sees three. Overrides apply when FastAPI resolves dependencies. They do not intercept ordinary Python calls, including our startup call. Therefore this test supplies valid startup configuration separately. Removing the token and clearing the cache then proves that startup rejects missing configuration.

## Mental model

**Validate at the boundary; consume the approved object inside.** Think of the provider as handing out a snapshot, not a live view of the environment.

“One snapshot” is a simplification: each process has its own cache, clearing it permits reconstruction, and separate provider functions have separate caches. None of these caches automatically watches files.

## How it works underneath

There are two independent reuse mechanisms. FastAPI normally reuses a dependency result within one request. Python's `lru_cache` wraps the provider and retains successful results across calls. Here the provider has no arguments, so all calls use the same cache entry. Setting `Depends(..., use_cache=False)` conceptually disables the request-level reuse; it would not remove the provider's Python cache.

The cache stores a reference to the returned object, not a copy. Mutating a shared settings object could affect later requests. `frozen=True` protects our scalar fields from ordinary reassignment, which supports this ownership policy.

The [Python cache documentation](https://docs.python.org/3.13/library/functools.html#functools.lru_cache) distinguishes safe cache bookkeeping from exactly-once execution: overlapping first calls may both execute the wrapped function. Our startup call fills the cache before request handling. Keep construction free of unrelated side effects; it should not create database records or send messages.

## Misconceptions

<Callout type="misconception" title="`Depends` caches settings for the whole server">
Its normal reuse lasts for a request. The decorator on our provider supplies reuse across requests within one process.
</Callout>

<Callout type="misconception" title="Editing `.env` updates the cached object">
Existing objects retain their values. Reconstruct in a controlled test, or restart workers with the new configuration during deployment.
</Callout>

<Callout type="misconception" title="My dependency override replaces every call">
FastAPI consults overrides during dependency resolution. A direct startup call still executes the original callable.
</Callout>

<Callout type="misconception" title="A masked secret is safe to return">
Masking is a display precaution. Choose public response fields explicitly, and avoid logging whole settings objects or raw validation inputs.
</Callout>

<Callout type="still-confused" title="Label each call site">
Write **Python calls it** beside the lifespan's `get_settings()`. Write **FastAPI resolves it** beside the route's `Depends(get_settings)`. Only the second label consults dependency overrides. Both normally reach the same cached provider, which explains why an override can change the route without changing startup.
</Callout>

## In practice

Keep configuration construction in one module that does not import routers. Routers can import the provider; application assembly imports routers. This direction avoids circular imports, where two modules need each other before either finishes loading.

Commit a documented example of the required variable names, with dummy values, while keeping actual credentials out of source control. Supply production secrets through the deployment environment or a controlled secret source. A required token without a development default prevents an accidental fallback from hiding missing configuration.

The laboratory's commands serve different purposes:

```bash title="Run from the example directory after installation"
python settings_demo.py
python cache_demo.py
python check_app.py
```

The first checks conversion, the second explains retained values, and the third verifies the application boundary. Their deterministic outputs appear above.

Caching avoids repeated source reads and validation. Multiple workers still construct independently; changing one worker's cache cannot update another. Treat configuration changes as a coordinated restart policy. The temporary environment and working-directory changes in `check_app.py` belong in this standalone test, not in concurrent request handlers.

For a short script with one configuration read, constructing `Settings()` once and passing it explicitly is simpler. A dependency provider pays off when multiple routes or tests need the same boundary.

## Design perspective

| Approach | Advantage | Cost or limitation |
|---|---|---|
| Construct inside each route | Very local code | Repeats work and makes replacement harder |
| Import a global settings object | Small amount of wiring | Configuration is required during import |
| Cached provider plus startup validation | Reuse, early errors, replaceable route dependency | Cache lifetime and test cleanup must be explicit |
| Application factory with supplied settings | Each app instance can own separate configuration | More assembly code; define a provider tied to that instance |

An **application factory** is a function that constructs and returns an app. It is a useful alternative when tests need several independently configured apps in one process. A module-level cached provider otherwise shares its result between those apps.

<Figure caption="Choose the simplest configuration owner that meets the lifetime requirement" alt="A decision flow chooses explicit construction for a script, a cached provider for one service configuration, or an application factory for independent app instances.">

```mermaid alt="Decision flow from needing FastAPI integration to choosing a provider or application factory."
flowchart TB
  Q{"Several FastAPI routes?"} -->|no| S["Construct once and pass explicitly"]
  Q -->|yes| I{"Independent apps in one process?"}
  I -->|no| P["Cached provider and startup check"]
  I -->|yes| F["Factory and app-owned settings"]
```

<Fragment slot="guide">
Follow the yes/no labels: first decide whether routes need a shared boundary, then decide whether the process contains one configuration owner or several.
</Fragment>
</Figure>

Stable deployment settings fit a process cache. Per-user preferences do not: their owner and lifetime are different. Frequently changing operational switches also need an explicit refresh policy rather than hidden mutation of this snapshot.

<Callout type="design" title="The review question">
Who constructs this configuration, when can construction fail, and how does a test replace it without changing another test's state?
</Callout>

## Exercises

The browser exercises isolate provider behavior with standard-library objects. Use the local integration check to verify the FastAPI-specific boundary as well.

<Exercises />

## Quiz

<Quiz />

## Engineering notes

A **worker** is a separate server process. A **cache hit** returns an existing result; a **cache miss** computes one. A **dependency override** supplies a replacement callable during FastAPI dependency resolution. The accompanying glossary collects these terms.

| Syntax | Purpose |
|---|---|
| `SettingsConfigDict(env_prefix="ACADEMY_")` | Match fields to prefixed source names |
| `Annotated[Settings, Depends(get_settings)]` | Declare a typed route dependency |
| `@lru_cache(maxsize=1)` | Retain the no-argument provider's result |
| `get_settings.cache_clear()` | Remove the saved result for later reconstruction |
| `app.dependency_overrides[get_settings]` | Select a replacement provider during resolution |

Review rules: validate before accepting traffic, keep shared settings read-only, return public response models, and restore test state in `finally`.

Interview prompt: Why can an override fix a route test while startup still fails? Because direct startup calls bypass dependency resolution. Follow-up: why can two worker processes disagree about a setting? Because each constructed its own snapshot from its own inputs.

<KeyPoints />

## Go deeper

<References />

## Checkpoint

<Checkpoint>

- Build a route that receives validated settings through a cached provider and rejects missing required configuration during startup.
- Explain the different lifetimes of request dependency reuse, the provider cache, and each worker process.
- Replace route settings in a test, prove the response changed, and restore the original behavior without exposing secrets.

</Checkpoint>

<MasteryChecklist />
''']
(root / 'index.mdx').write_text(''.join(parts))
