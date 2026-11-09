# Software Engineer Concept Map (Python)

Nov 9, 2026 · @Alireza Nazari

Every concept, tool and technology to learn to become a software engineer who can both design and build, in learning order, with Python as the main language. Companion to the roadmap doc: that one has resources and projects; this one is the complete list of what to know.

## How to read this list

Each stage lists the concepts (ideas you must understand), the tools (software you must be able to use) and the Python specifics. Learn a stage's items in the order written; the stages build on each other. Items marked *(awareness)* you only need to recognize and know when they apply, not master. Everything else you should be able to explain in plain words and use in code. Nothing here is optional for a backend / full-stack software engineer except the awareness items.

Main language: Python. Second language, from Stage 5: TypeScript (for the frontend). Third, in Stage 8: Go (for one service, to understand static typing and concurrency as infrastructure teams use them). Two weeks of C in Stage 3, for memory.

## Stage 0 — Environment and tooling

**Operating system and shell**

- Unix/Linux basics: file system hierarchy (`/etc`, `/var`, `/usr`, `/home`, `/tmp`), absolute vs relative paths, hidden files, permissions (`rwx`, owner/group/other, `chmod`, `chown`, `sudo`), symbolic links.
- Shell (bash/zsh): navigation (`cd`, `ls`, `pwd`), file operations (`mkdir`, `touch`, `cp`, `mv`, `rm`, `cat`, `less`, `head`, `tail`, `wc`), search (`grep`, `find`, `which`), text processing (`sort`, `uniq`, `cut`, `awk`, `sed`, `tr`, `xargs`), pipes `|`, redirection (`>`, `>>`, `<`, `2>`, `2>&1`), environment variables (`export`, `$PATH`, `.bashrc`/`.zshrc`), aliases, shell scripting basics (variables, `if`, `for`, functions, exit codes `$?`), job control (`&`, `jobs`, `fg`, `bg`, `Ctrl+C`, `Ctrl+Z`), processes (`ps`, `top`/`htop`, `kill`, signals), `curl`, `wget`, `ssh`, `scp`, `tar`, `zip`, `man`.
- WSL2 if on Windows; Homebrew on macOS; `apt` on Debian/Ubuntu.

**Editor and IDE**

- VS Code: command palette, extensions (Python, Pylance, Ruff, GitLens, Docker, REST Client), settings and workspace settings, integrated terminal, go to definition / find references / rename symbol, multi-cursor, snippets, debugging configuration (`launch.json`), remote development (SSH, containers, WSL). PyCharm as the alternative.

**Version control: Git and GitHub**

- Concepts: repository, working directory, staging area (index), commit, hash (SHA), HEAD, branch, remote, origin, upstream, tag, the commit graph (DAG), fast-forward vs merge commit, detached HEAD.
- Commands: `init`, `clone`, `status`, `add`, `commit`, `log` (`--oneline --graph`), `diff`, `show`, `branch`, `checkout`/`switch`, `merge`, `rebase`, `pull`, `push`, `fetch`, `remote`, `stash`, `tag`, `reset` (soft/mixed/hard), `revert`, `cherry-pick`, `reflog`, `bisect`, `blame`, `.gitignore`, `.gitattributes`.
- Resolving merge conflicts; interactive rebase to squash/reorder; amending commits; conventional commit messages; SSH keys and credential setup; GPG/SSH commit signing *(awareness)*.
- GitHub: repositories, README, issues, pull requests, reviews, forks, GitHub Pages, releases, Actions (later), branch protection rules, Dependabot.

**Python environment management**

- Python versions: `pyenv` (or `uv python`), what `python3 -m` does, `sys.executable`, the difference between system Python and your project's Python.
- Virtual environments: `venv`, activation, why one per project; `uv` as the modern all-in-one (venv + pip + lockfile); `pip`, `requirements.txt`, `pip freeze`, pinning, `pip-tools`; `pyproject.toml`, `poetry` *(awareness)*; `pipx` for CLI tools; `conda` *(awareness, data science)*.
- `PYTHONPATH`, how imports are resolved, `__pycache__`, `.pyc`.

**Documentation and learning habits**

- Reading official documentation, changelogs and source code; reading a stack trace bottom-up and top-down; Markdown syntax; writing a README (purpose, install, run, test, structure); keeping a learning journal.

## Stage 1 — The Python language, complete

**Basics**

- Syntax and indentation; statements vs expressions; comments and docstrings; the REPL; running scripts; `if __name__ == "__main__"`.
- Types: `int` (arbitrary precision), `float` (IEEE 754, `0.1 + 0.2`, `math.isclose`), `complex`, `bool`, `str`, `bytes`, `None`; `type()`, `isinstance()`; dynamic and strong typing; truthiness and falsy values.
- Operators: arithmetic (`//`, `%`, `**`), comparison, chained comparisons, logical (`and`/`or`/`not`, short-circuit), identity (`is` vs `==`), membership (`in`), bitwise, operator precedence, augmented assignment, walrus operator `:=`.
- Variables and names: binding, rebinding, references vs objects, mutability, `id()`, interning *(awareness)*, shallow vs deep copy (`copy` module), aliasing bugs.
- Control flow: `if`/`elif`/`else`, conditional expressions, `for`, `while`, `break`, `continue`, `else` on loops, `pass`, `range`, `enumerate`, `zip`, `reversed`, `sorted`, `match`/`case` structural pattern matching.

**Strings and text**

- Literals (single/double/triple quotes, raw strings, escape sequences), immutability, indexing and slicing, methods (`split`, `join`, `strip`, `replace`, `find`, `startswith`, `upper`/`lower`/`title`, `isdigit`, `zfill`, `center`), f-strings and format specs (`{x:.2f}`, `{x:>10}`, `{x!r}`), `%` and `.format` *(awareness)*, Unicode vs bytes, `encode`/`decode`, UTF-8, normalization *(awareness)*, `str` vs `repr`, regular expressions (`re`: `match`, `search`, `findall`, `sub`, groups, named groups, flags, compiled patterns).

**Collections**

- `list` (indexing, slicing, methods, sorting with `key`, stability, list comprehension, nested lists, copying pitfalls), `tuple` (immutability, packing/unpacking, star unpacking, as dict keys, `namedtuple`), `dict` (keys/values/items, insertion order, `get`, `setdefault`, `pop`, `update`, merging with `|`, dict comprehension, hashability), `set`/`frozenset` (operations: union, intersection, difference, subset; comprehension), `collections` (`defaultdict`, `Counter`, `deque`, `OrderedDict`, `ChainMap`), `array`, `heapq`, `bisect`, `itertools` (`chain`, `product`, `permutations`, `combinations`, `groupby`, `islice`, `accumulate`, `cycle`, `count`, `zip_longest`), `functools` (`reduce`, `partial`, `lru_cache`/`cache`, `wraps`, `total_ordering`, `singledispatch`).
- Iteration protocol: iterables vs iterators, `iter()`/`next()`, `StopIteration`, generators (`yield`, generator expressions, `yield from`, `send`), lazy evaluation, infinite generators, `map`/`filter`/`zip` as lazy objects.

**Functions**

- Definition, positional and keyword arguments, default values (mutable default pitfall), `*args`, `**kwargs`, keyword-only and positional-only parameters (`/`, `*`), return values and multiple returns, `None` return, docstrings, annotations.
- Scope: LEGB rule, `global`, `nonlocal`, closures, late binding in closures.
- First-class functions, higher-order functions, `lambda`, recursion (base/recursive case, recursion limit, `sys.setrecursionlimit`), memoization.
- Decorators: function decorators, decorators with arguments, class decorators, stacking, `functools.wraps`, built-ins (`@staticmethod`, `@classmethod`, `@property`, `@functools.cache`, `@dataclass`).

**Object-oriented programming**

- Classes and instances, `__init__`, `self`, instance vs class attributes, methods, `@classmethod`/`@staticmethod`, `@property` with setters/deleters, name mangling and `_private` convention, `__slots__`.
- Inheritance: single, multiple, MRO and `super()`, method overriding, `isinstance`/`issubclass`, abstract base classes (`abc.ABC`, `@abstractmethod`), mixins, composition vs inheritance.
- Dunder/magic methods: `__repr__`, `__str__`, `__eq__`, `__hash__`, `__lt__` etc., `__len__`, `__getitem__`/`__setitem__`, `__iter__`/`__next__`, `__contains__`, `__call__`, `__enter__`/`__exit__`, `__add__` and operator overloading, `__bool__`, `__getattr__`/`__getattribute__`/`__setattr__`, `__new__`, `__init_subclass__`, `__class_getitem__` *(awareness)*.
- Protocols and duck typing; `typing.Protocol` for structural typing; dataclasses (`field`, `default_factory`, `frozen`, `order`, `__post_init__`, `slots`); `enum.Enum`, `IntEnum`, `Flag`, `auto`; `NamedTuple`; descriptors *(awareness)*; metaclasses *(awareness)*.

**Errors and exceptions**

- Exception hierarchy (`BaseException`, `Exception`, `ValueError`, `TypeError`, `KeyError`, `IndexError`, `AttributeError`, `FileNotFoundError`, `ZeroDivisionError`, `StopIteration`, `KeyboardInterrupt`), `try`/`except`/`else`/`finally`, catching multiple, exception chaining (`raise ... from`), custom exceptions, `assert` (and why not for validation), `warnings`, EAFP vs LBYL, exception groups and `except*` *(awareness)*, reading tracebacks, `traceback` module, `logging.exception`.

**Modules, packages and the standard library**

- `import` forms, relative vs absolute imports, `__init__.py`, `__all__`, `__name__`, module caching (`sys.modules`), circular imports, namespace packages *(awareness)*, project layout (`src/` layout), entry points and `console_scripts`.
- Standard library to know: `os`, `os.path`, `pathlib`, `sys`, `shutil`, `glob`, `tempfile`, `io`, `json`, `csv`, `pickle` (and its security risk), `datetime`/`zoneinfo` (naive vs aware, UTC, ISO 8601, timezones, DST), `time`, `calendar`, `math`, `statistics`, `random`, `secrets`, `decimal` (money), `fractions`, `logging` (loggers, handlers, formatters, levels, config, structured logging), `argparse`, `subprocess`, `threading`, `multiprocessing`, `concurrent.futures`, `asyncio`, `queue`, `socket`, `http.server`, `urllib`, `uuid`, `hashlib`, `hmac`, `base64`, `struct`, `dataclasses`, `typing`, `abc`, `enum`, `contextlib`, `operator`, `string`, `textwrap`, `pprint`, `copy`, `weakref` *(awareness)*, `inspect`, `unittest`, `doctest`, `timeit`, `cProfile`, `pdb`, `sqlite3`, `zipfile`, `gzip`, `configparser`, `tomllib`, `platform`, `signal`, `atexit`.

**Files, I/O and context managers**

- `open` modes, text vs binary, encodings, `with`, reading line by line vs whole, writing, appending, `pathlib.Path` operations, file position (`seek`/`tell`), buffering, `stdin`/`stdout`/`stderr`, context managers (`contextlib.contextmanager`, `ExitStack`, `suppress`), working with CSV, JSON (`dumps`/`loads`, `indent`, `default`, `object_hook`), TOML/YAML (`PyYAML`), environment variables (`os.environ`, `python-dotenv`).

**Type hints and static analysis**

- Annotations, `list[int]`, `dict[str, int]`, `tuple[int, ...]`, `Optional`/`X | None`, `Union`, `Any`, `Callable`, `Iterable`/`Iterator`/`Sequence`/`Mapping`, `TypedDict`, `Literal`, `Final`, `ClassVar`, `TypeVar` and generics, `Generic`, `Protocol`, `overload`, `cast`, `TYPE_CHECKING`, `Self`, `ParamSpec` *(awareness)*, `NewType`, forward references; type checkers (mypy, pyright), gradual typing, `# type: ignore`, stubs *(awareness)*.

**Concurrency in Python (introduced here, deepened in Stage 3)**

- The GIL and what it means; `threading` (I/O-bound), `multiprocessing` (CPU-bound), `concurrent.futures` (`ThreadPoolExecutor`, `ProcessPoolExecutor`, `as_completed`), `asyncio` (`async`/`await`, event loop, coroutines, tasks, `gather`, `create_task`, `wait_for`, timeouts, `asyncio.Queue`, `Semaphore`, async context managers and iterators, `async for`), when to use which.

**Tooling and code quality**

- Formatting: `black` or `ruff format`; linting: `ruff` (or `flake8`, `pylint`); import sorting; type checking: `mypy`/`pyright`; `pre-commit` hooks; PEP 8, PEP 20 (Zen), PEP 257 (docstrings), PEP 484 (type hints); docstring styles (Google/NumPy); `EditorConfig`.
- Testing: `pytest` (test discovery, `assert` rewriting, fixtures and scopes, `conftest.py`, parametrize, markers, `tmp_path`, `monkeypatch`, `capsys`, `raises`, `approx`), `unittest.mock` (`Mock`, `MagicMock`, `patch`, `side_effect`, `assert_called_with`), `pytest-cov` and coverage, `pytest-mock`, `hypothesis` *(awareness)*, `tox`/`nox` *(awareness)*, test naming and the arrange/act/assert structure.
- Debugging: `pdb`/`breakpoint()`, VS Code debugger, `print` vs `logging`, `icecream` *(awareness)*; profiling: `cProfile`, `timeit`, `line_profiler`, `memory_profiler`, `py-spy` *(awareness)*.
- Packaging: `pyproject.toml`, build backends (`hatchling`/`setuptools`), `build`, `twine`, publishing to PyPI/Test PyPI, semantic versioning, wheels vs sdists, entry points, `__version__`.
- CLI building: `argparse`, `typer`/`click`, `rich` for output.
- HTTP clients: `requests`, `httpx` (sync and async), timeouts, retries, sessions, JSON, headers, auth, status codes, error handling.

**How Python runs (introduced here, deepened in Stage 3)**

- CPython, bytecode, `.pyc`, the interpreter loop, reference counting and the cyclic garbage collector, `sys.getrefcount`, `gc`, memory model, why Python is slow and when it doesn't matter, PyPy/Cython/`numba`/C extensions *(awareness)*, Python version differences and what changed in recent releases.

## Stage 2 — Data structures and algorithms

**Analysis**

- Big-O, Big-Ω, Big-Θ; best/average/worst case; time vs space complexity; amortized analysis; constant factors and why they matter in practice; complexity of every built-in Python operation (list append/insert/pop, `in` on list vs set, dict lookup, string concatenation, slicing, sorting); recurrence relations and the master theorem *(awareness)*.

**Data structures (understand, implement from scratch, know the Python equivalent)**

- Static and dynamic arrays (resizing, amortized append, cache locality) — `list`.
- Strings as sequences; string builders; immutable strings and the O(n²) concatenation trap.
- Linked lists: singly, doubly, circular; sentinel nodes; when they are actually useful (LRU cache, queues) — `collections.deque`.
- Stack, queue, deque, circular buffer — `list`, `deque`, `queue.Queue`.
- Hash tables: hash functions, collisions, chaining vs open addressing, load factor and resizing, why ordering is insertion order in CPython dicts, hashability and `__hash__`/`__eq__` contract — `dict`, `set`.
- Trees: terminology (root, leaf, depth, height, subtree), binary tree, traversals (pre/in/post-order, level-order), binary search tree (insert/search/delete, degeneration), balanced trees (AVL, red-black — idea and guarantees), B-tree and B+ tree (why databases use them), heaps (binary min/max heap, heapify, sift up/down) — `heapq`, trie (prefix tree), segment tree and Fenwick tree *(awareness)*, k-d tree and quadtree *(awareness, geo)*.
- Priority queue — `heapq`, `queue.PriorityQueue`.
- Graphs: directed/undirected, weighted, cyclic/acyclic, DAG, connected components, adjacency list vs adjacency matrix vs edge list, sparse vs dense, implicit graphs.
- Disjoint set / union-find with path compression and union by rank.
- LRU and LFU cache; bloom filter; skip list *(awareness)*; consistent hashing ring (introduced here, used in Stage 8).
- Abstract data types vs concrete implementations; interfaces; choosing by access pattern.

**Algorithms**

- Searching: linear, binary search (and its variants: first/last occurrence, lower/upper bound, binary search on the answer space) — `bisect`.
- Sorting: bubble, selection, insertion, merge sort, quicksort (partitioning, pivot choice, worst case), heap sort, counting sort, radix sort, bucket sort; stability; in-place vs not; Timsort (Python's `sorted`); sorting with keys and multiple criteria; `functools.cmp_to_key`.
- Recursion and divide and conquer; recursion tree; converting recursion to iteration with an explicit stack; tail recursion *(awareness)*.
- Two pointers, sliding window (fixed and variable), prefix sums and difference arrays, fast and slow pointers (cycle detection), monotonic stack and queue, intervals (merge, insert, overlap), cyclic sort, Kadane's algorithm, Boyer-Moore majority vote, Dutch national flag, reservoir sampling *(awareness)*.
- Hashing techniques: frequency maps, two-sum pattern, anagram grouping, rolling hash (Rabin-Karp).
- String algorithms: palindromes, KMP *(awareness)*, longest common prefix, string matching with tries, edit distance.
- Trees: DFS/BFS on trees, lowest common ancestor, diameter, serialization, validation of BST, tree DP.
- Graphs: BFS, DFS (iterative and recursive), topological sort (Kahn's and DFS-based), cycle detection (directed and undirected), shortest paths (BFS on unweighted, Dijkstra with a heap, Bellman-Ford, Floyd-Warshall — idea), A\* with heuristics, minimum spanning tree (Kruskal with union-find, Prim), bipartite check, connected and strongly connected components (Tarjan/Kosaraju — idea), grid problems as graphs (islands, flood fill), union-find applications.
- Dynamic programming: overlapping subproblems and optimal substructure, memoization (top-down) vs tabulation (bottom-up), 1D DP (climbing stairs, house robber, coin change), 2D DP (grid paths, LCS, edit distance), knapsack (0/1, unbounded), longest increasing subsequence, partition problems, DP on strings, DP on intervals, state compression *(awareness)*, bitmask DP *(awareness)*.
- Greedy algorithms and exchange arguments; when greedy fails; activity selection, interval scheduling, Huffman coding *(awareness)*.
- Backtracking: subsets, permutations, combinations, N-queens, Sudoku, word search; pruning.
- Bit manipulation: AND/OR/XOR/NOT, shifts, masks, counting bits, power of two checks, XOR tricks, two's complement.
- Math for algorithms: GCD/LCM (Euclid), primes and sieve of Eratosthenes, modular arithmetic, fast exponentiation, combinatorics basics, probability basics.
- Problem-solving method: restate, examples, brute force, identify the pattern, optimize, code, test with edge cases (empty, one element, duplicates, negative, overflow, large input), state complexity.

**Problem practice targets**

- 150 curated problems across all patterns above; implement every data structure with tests; benchmark your implementations against Python built-ins; profile and explain the differences.

## Stage 3 — Computer systems, operating systems and networking

**Number representation and hardware**

- Binary, octal, hexadecimal; bits, bytes, words; unsigned and signed integers, two's complement, overflow and wraparound; fixed-width types; IEEE 754 floating point (sign/exponent/mantissa, precision, NaN, infinity, rounding error, why not for money); character encodings (ASCII, Latin-1, UTF-8/16/32, code points vs bytes, BOM); endianness.
- Von Neumann architecture; CPU (ALU, registers, program counter, instruction cycle, pipelining, branch prediction — idea), clock speed, cores and hyperthreading, SIMD *(awareness)*; memory hierarchy (registers → L1/L2/L3 cache → RAM → SSD → HDD → network) and latency numbers; cache lines, locality, cache misses, false sharing *(awareness)*; buses and I/O devices; GPUs vs CPUs *(awareness)*.
- Boot process *(awareness)*: BIOS/UEFI, bootloader, kernel.

**Programs and memory**

- Source → compiler → object code → linker → executable; interpreters; bytecode VMs; JIT compilation; static vs dynamic linking; shared libraries (`.so`/`.dll`); ABI *(awareness)*.
- Process memory layout: text, data, BSS, heap, stack; stack frames and the call stack; stack overflow; heap allocation (`malloc`/`free`), fragmentation; pointers, addresses, dereferencing, null pointers, dangling pointers, buffer overflows, use-after-free; memory leaks; garbage collection strategies (reference counting, mark-and-sweep, generational); virtual memory, pages, page tables, page faults, swapping, memory-mapped files.
- Two weeks of C: variables and types, pointers and arrays, strings as char arrays, structs, `malloc`/`free`, function pointers, header files, `gcc`, `make`, `valgrind`/sanitizers, writing a linked list and a hash table in C.

**Operating systems**

- Kernel vs user space; system calls; the OS as resource manager; Linux, macOS and Windows differences; POSIX.
- Processes: PID, parent/child, `fork`/`exec`, process states, zombies and orphans, signals (`SIGINT`, `SIGTERM`, `SIGKILL`, `SIGHUP`, handlers), exit codes, daemons, `nice` and priorities.
- Threads: threads vs processes, shared memory, thread stacks, user vs kernel threads, green threads/coroutines, thread pools.
- Scheduling: preemptive vs cooperative, time slices, context switching cost, schedulers (CFS idea), real-time *(awareness)*.
- Concurrency: race conditions, critical sections, mutexes/locks, reentrant locks, semaphores, condition variables, spinlocks, read-write locks, atomic operations and compare-and-swap, deadlock (four conditions, prevention, detection), livelock, starvation, lock ordering, lock-free structures *(awareness)*, producer-consumer, readers-writers, dining philosophers; the Python GIL in this context.
- Asynchronous I/O: blocking vs non-blocking I/O, `select`/`poll`/`epoll`/`kqueue`, the event loop (Node.js, `asyncio`, `uvloop`), callbacks vs promises vs coroutines, I/O-bound vs CPU-bound, C10K problem, reactor and proactor patterns *(awareness)*.
- Inter-process communication: pipes, named pipes, Unix domain sockets, shared memory, message queues, signals.
- File systems: inodes, directories, hard vs soft links, permissions and ownership, file descriptors, `open`/`read`/`write`/`close`, buffering, `fsync` and durability, journaling, mount points, ext4/APFS/NTFS *(awareness)*, `/proc` and `/sys`, disk usage (`df`, `du`), I/O scheduling *(awareness)*.
- Linux administration: distributions and package managers (`apt`, `yum`/`dnf`), users and groups, `sudo`, `systemd` (units, `systemctl`, `journalctl`), services and daemons, `cron`/timers, logs in `/var/log`, log rotation, environment and shell startup files, `ulimit`, `top`/`htop`/`vmstat`/`iostat`/`free`, `ps`/`pgrep`/`kill`, `lsof`, `strace`/`ltrace` *(awareness)*, `tmux`/`screen`, SSH (keys, `authorized_keys`, config, port forwarding, agent), `rsync`, `scp`, `ufw`/`iptables` basics, swap, time sync (NTP), locales, hostname and `/etc/hosts`.

**Networking**

- Models: OSI 7 layers and the TCP/IP 4-layer model; encapsulation; what each layer is responsible for.
- Link layer: Ethernet, MAC addresses, ARP, switches, Wi-Fi *(awareness)*, MTU and fragmentation.
- Internet layer: IP, IPv4 (addresses, classes, CIDR, subnets and masks, private ranges, loopback), IPv6 (basics), routing and routers, default gateway, NAT and port forwarding, ICMP (`ping`, `traceroute`), TTL, BGP and autonomous systems *(awareness)*.
- Transport layer: ports and sockets, TCP (three-way handshake, four-way teardown, sequence numbers, ACKs, retransmission, flow control and windows, congestion control — slow start, Nagle's algorithm, TIME\_WAIT, head-of-line blocking, keep-alive), UDP (datagrams, no guarantees, when to use), QUIC *(awareness)*.
- Naming: DNS (resolvers, recursive vs authoritative servers, root/TLD/authoritative hierarchy, record types — A, AAAA, CNAME, MX, TXT, NS, SRV, PTR — TTL and caching, propagation, `dig`/`nslookup`, `/etc/hosts`, DNS over HTTPS *(awareness)*), domain registration, zones.
- Security layer: TLS/SSL (handshake, certificates, certificate authorities and chains of trust, public/private keys, symmetric session keys, SNI, certificate pinning *(awareness)*, Let's Encrypt and ACME, TLS termination, mTLS), HTTPS, SSH protocol basics, VPNs *(awareness)*.
- Application layer — HTTP in depth: request/response structure, methods (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS), safety and idempotency of methods, status code classes and the common codes (200, 201, 202, 204, 301, 302, 304, 307, 308, 400, 401, 403, 404, 405, 409, 410, 412, 413, 415, 422, 429, 500, 501, 502, 503, 504), headers (`Content-Type`, `Content-Length`, `Accept`, `Authorization`, `Cookie`/`Set-Cookie`, `Cache-Control`, `ETag`/`If-None-Match`, `Last-Modified`, `Location`, `User-Agent`, `Host`, `Origin`, `Referer`, `X-Forwarded-For`), MIME types, query strings and URL encoding, URL structure, cookies (attributes: `HttpOnly`, `Secure`, `SameSite`, `Domain`, `Path`, `Expires`), caching (browser cache, proxy cache, validation vs expiration), compression (`gzip`, `br`), chunked transfer, content negotiation, redirects, HTTP/1.0 vs 1.1 (keep-alive, pipelining) vs HTTP/2 (multiplexing, header compression, server push) vs HTTP/3 (QUIC), CORS (preflight, `Access-Control-*` headers), same-origin policy.
- Real-time: WebSockets (handshake, frames, use cases), Server-Sent Events, long polling, WebRTC *(awareness)*.
- Other protocols *(awareness level)*: FTP/SFTP, SMTP/IMAP/POP3 (how email works, SPF/DKIM/DMARC), NTP, DHCP, LDAP, MQTT (IoT), gRPC over HTTP/2.
- Infrastructure on the path: load balancers (L4 vs L7), reverse proxies (Nginx, HAProxy, Caddy, Traefik), forward proxies, CDNs and edge caching, anycast *(awareness)*, firewalls, API gateways (detail in Stage 8).
- Tools: `curl` (verbose, headers, methods, data), `wget`, `ping`, `traceroute`/`mtr`, `dig`, `nslookup`, `netstat`/`ss`, `nc` (netcat), `tcpdump`, Wireshark, `openssl s_client`, browser DevTools Network tab, Postman/Bruno/HTTPie.
- Socket programming in Python: `socket` module (TCP server/client, UDP, `bind`/`listen`/`accept`/`connect`/`send`/`recv`), handling multiple clients (threads, `selectors`, `asyncio` streams), building a minimal HTTP server by hand, `http.server`, `urllib`, `httpx`.
- The full story: what happens when you type a URL and press Enter, from keyboard to pixels, with every layer above.

## Stage 4 — Databases and data stores

**Data modeling**

- Entities, attributes, relationships (one-to-one, one-to-many, many-to-many with junction tables), cardinality, ER diagrams, conceptual vs logical vs physical models; primary keys (natural vs surrogate, auto-increment vs UUID vs ULID), foreign keys and referential integrity (`ON DELETE CASCADE`/`SET NULL`/`RESTRICT`), constraints (`NOT NULL`, `UNIQUE`, `CHECK`, `DEFAULT`), composite keys, soft deletes, audit columns (`created_at`, `updated_at`), polymorphic associations, tree structures in SQL (adjacency list, materialized path, closure table), temporal data and history tables, multi-tenancy models (shared schema with tenant ID, schema per tenant, database per tenant).
- Normalization: functional dependencies, 1NF, 2NF, 3NF, BCNF, anomalies they prevent; denormalization for reads; star and snowflake schemas (analytics).

**SQL (PostgreSQL dialect)**

- DDL: `CREATE`/`ALTER`/`DROP` `TABLE`, data types (`integer`, `bigint`, `serial`/`identity`, `numeric`/`decimal`, `real`/`double`, `boolean`, `text`/`varchar`, `date`, `timestamp` vs `timestamptz`, `interval`, `uuid`, `jsonb`, `bytea`, arrays, enums, ranges), schemas, sequences, views, materialized views (and refresh), indexes, partitions (range, list, hash), table inheritance *(awareness)*.
- DML and queries: `SELECT`, `WHERE`, `ORDER BY`, `LIMIT`/`OFFSET`, `DISTINCT`, aliases, `JOIN` types (`INNER`, `LEFT`, `RIGHT`, `FULL`, `CROSS`, self-join, lateral join), `GROUP BY`, `HAVING`, aggregates (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `STRING_AGG`, `ARRAY_AGG`, `BOOL_AND`), subqueries (scalar, correlated, `IN`, `EXISTS`), CTEs (`WITH`, recursive CTEs), window functions (`ROW_NUMBER`, `RANK`, `DENSE_RANK`, `LAG`, `LEAD`, `FIRST_VALUE`, `SUM() OVER`, partitions, frames), set operations (`UNION`/`UNION ALL`/`INTERSECT`/`EXCEPT`), `CASE`, `COALESCE`, `NULLIF`, NULL semantics and three-valued logic, string/date/math functions, `INSERT`, `UPDATE`, `DELETE`, `INSERT ... ON CONFLICT` (upsert), `RETURNING`, `TRUNCATE`, `COPY` for bulk load, JSONB operators and functions, full-text search (`tsvector`, `tsquery`, `GIN`), `EXPLAIN`/`EXPLAIN ANALYZE`, `generate_series`, `LATERAL`, `DISTINCT ON`.
- Transactions and concurrency: ACID, `BEGIN`/`COMMIT`/`ROLLBACK`, savepoints, isolation levels (read uncommitted, read committed, repeatable read, serializable) and the anomalies (dirty read, non-repeatable read, phantom read, lost update, write skew), MVCC (how Postgres implements it, VACUUM, bloat), locks (row-level, table-level, advisory, `SELECT ... FOR UPDATE`/`SKIP LOCKED`), deadlocks and detection, optimistic locking with version columns, long transactions and their cost, idempotent writes.
- Indexing and performance: B-tree indexes, composite indexes and column order (leftmost prefix), covering indexes (`INCLUDE`), partial indexes, expression indexes, unique indexes, hash/GIN/GiST/BRIN indexes and when each applies, index selectivity and cardinality, when indexes hurt (writes, storage), reading query plans (seq scan, index scan, index-only scan, bitmap scan, nested loop, hash join, merge join, sort, cost estimates, actual vs estimated rows), statistics and `ANALYZE`, the N+1 problem and eager loading, pagination (offset vs keyset/cursor), `SELECT *` costs, connection overhead and pooling, slow query logging, query caching, table partitioning for size, archiving.
- Operations: users, roles and grants, `psql` and GUI clients (DBeaver, TablePlus, pgAdmin), configuration basics (`shared_buffers`, `work_mem`, `max_connections`), connection pooling (PgBouncer, pgpool), backups (`pg_dump`/`pg_restore`, base backups, WAL, point-in-time recovery), replication (streaming, primary/replica, synchronous vs asynchronous, read replicas, failover), logical replication *(awareness)*, monitoring (`pg_stat_activity`, `pg_stat_statements`), upgrades, extensions (`pgcrypto`, `uuid-ossp`, `pg_trgm`, PostGIS, pgvector, TimescaleDB).
- Security: SQL injection and parameterized queries, least-privilege database users, encryption at rest, TLS connections, row-level security *(awareness)*, auditing.

**Python database access**

- Drivers: `psycopg` (v3, sync and async), `asyncpg`, `sqlite3`; DB-API 2.0; cursors, parameter binding, transactions in drivers, connection pools.
- SQLAlchemy 2.x: Core (engine, connection, `text`, table objects, select/insert/update constructs) and ORM (declarative models, `Mapped` type annotations, relationships and `back_populates`, lazy vs eager loading — `selectinload`/`joinedload`, sessions and the unit of work, identity map, flush vs commit, `expire_on_commit`, async sessions), hybrid properties *(awareness)*, events *(awareness)*; when to drop to raw SQL.
- Alternatives to know: Django ORM (querysets, `select_related`/`prefetch_related`, migrations, F/Q objects), SQLModel, Peewee *(awareness)*, Tortoise ORM *(awareness)*.
- Migrations: Alembic (autogenerate, revision scripts, upgrade/downgrade, branching, data migrations), Django migrations, migration safety (adding NOT NULL columns to big tables, backfills, expand/contract, zero-downtime), schema versioning in CI.
- Repository and data-access patterns (detailed in Stage 6); test databases (transaction rollback per test, `testcontainers`, factories with `factory_boy`/`polyfactory`, fixtures), seeding data.

**Key-value and caching: Redis**

- Data types (strings, hashes, lists, sets, sorted sets, bitmaps, HyperLogLog, streams, geospatial), commands and complexity, TTL and expiration, eviction policies (LRU/LFU), persistence (RDB snapshots vs AOF), transactions (`MULTI`/`EXEC`), Lua scripting, pipelining, pub/sub, Redis Streams as a lightweight queue, keyspace design and naming, memory limits, replication and Sentinel, Redis Cluster and hash slots, `redis-py` (sync/async), common uses (cache-aside, session store, rate limiter with sliding window, distributed lock with Redlock and its caveats, leaderboards with sorted sets, counters, queues), cache stampede/thundering herd and mitigations (locking, early refresh, jitter), cache invalidation strategies (TTL, write-through, write-behind, cache-aside, event-based), Memcached as the alternative *(awareness)*, Valkey/KeyDB *(awareness)*.

**Document databases: MongoDB**

- Documents and collections, BSON, schema design (embedding vs referencing, bucket pattern, extended reference), `_id` and ObjectId, CRUD and query operators, aggregation pipeline (`$match`, `$group`, `$lookup`, `$unwind`, `$project`, `$sort`), indexes (single, compound, multikey, text, TTL, geospatial), transactions and their limits, replica sets, sharding and shard keys, change streams, schema validation, `pymongo`/`motor`, when a document store is the right choice and when it is a trap; Firestore/DynamoDB document modes *(awareness)*.

**Wide-column and key-value at scale** *(awareness, but know the model)*

- Apache Cassandra and ScyllaDB: partition keys and clustering columns, query-first modeling, tunable consistency, write-heavy workloads, compaction, tombstones. Amazon DynamoDB: tables, partition/sort keys, single-table design, GSIs/LSIs, capacity modes, streams, TTL. HBase/Bigtable: the model behind them.

**Graph databases: Neo4j**

- Property graph model (nodes, labels, relationships with direction and type, properties); Cypher query language (`MATCH`, `CREATE`, `MERGE`, `WHERE`, `RETURN`, `WITH`, `OPTIONAL MATCH`, variable-length paths `[*1..3]`, `shortestPath`, aggregations, `UNWIND`, parameters), indexes and constraints (uniqueness, node key), schema design for graphs (when to model something as a node vs a property vs a relationship), graph algorithms via the Graph Data Science library (PageRank, community detection/Louvain, centrality, similarity, pathfinding), import with `LOAD CSV` and `neo4j-admin import`, the official Python driver (`neo4j`), Neo4j Browser and Bloom, APOC procedures, clustering and causal consistency *(awareness)*; use cases (fraud detection, recommendations, knowledge graphs, identity/access, network topology, dependency analysis); alternatives — Amazon Neptune, ArangoDB, Memgraph, JanusCassandra/TigerGraph *(awareness)*; RDF, SPARQL and triple stores vs property graphs *(awareness)*; `networkx` for in-memory graphs in Python.

**Search engines: Elasticsearch / OpenSearch**

- Inverted index, analyzers and tokenizers, stemming and stop words, mappings and field types (`text` vs `keyword`), indices and shards and replicas, documents and bulk indexing, Query DSL (`match`, `multi_match`, `term`, `bool` with `must`/`should`/`filter`, `range`, fuzzy, phrase, prefix), relevance scoring (TF-IDF, BM25), aggregations (terms, histogram, date histogram, nested), pagination (`from`/`size`, `search_after`, scroll), highlighting, suggesters and autocomplete, index lifecycle and aliases for zero-downtime reindexing, `elasticsearch-py`/`opensearch-py`, Kibana/OpenSearch Dashboards, the ELK/EFK stack for logs, synchronizing from a primary database (CDC, dual writes and their problems); alternatives — Meilisearch, Typesense, Apache Solr, Algolia *(awareness)*; when Postgres full-text search is enough.

**Time-series, vector, spatial and other specialized stores**

- Time-series: TimescaleDB (hypertables, continuous aggregates, compression), InfluxDB, Prometheus's TSDB, ClickHouse for analytics *(awareness)*; downsampling and retention.
- Vector databases and embeddings: pgvector, Qdrant, Weaviate, Pinecone, Milvus, Chroma; approximate nearest neighbor indexes (HNSW, IVF), distance metrics (cosine, dot product, Euclidean), hybrid search (vector + keyword), use in RAG and semantic search.
- Spatial: PostGIS (geometry/geography types, spatial indexes, `ST_Distance`, `ST_Within`), geohashing, H3 *(awareness)*, quadtrees.
- Object storage: Amazon S3 and compatibles (MinIO, GCS, Azure Blob) — buckets, keys, prefixes, versioning, lifecycle rules, storage classes, presigned URLs, multipart upload, consistency model, `boto3`; files never go in the relational database.
- Embedded: SQLite (when it is the right choice, WAL mode, limits), DuckDB (analytics on files), LevelDB/RocksDB *(awareness)*.
- Message/event logs as storage: Kafka (Stage 8).
- Ledger and blockchain-style append-only stores *(awareness)*.

**Database internals (understand, do not implement)**

- Storage engines: B-tree-based vs LSM-tree-based (write amplification, compaction, SSTables, memtables, bloom filters in LSM), write-ahead logs and crash recovery, page layout, buffer pool, row-oriented vs column-oriented storage and when each wins, compression, query planner and optimizer (cost-based), join algorithms, distributed query execution *(awareness)*, OLTP vs OLAP vs HTAP.

**Data engineering and analytics** *(awareness for a backend engineer, know the vocabulary)*

- Data warehouses (Snowflake, BigQuery, Redshift), data lakes and lakehouses (Parquet, Iceberg, Delta Lake), ETL vs ELT, batch pipelines and orchestration (Airflow, Dagster, Prefect), `pandas`/`polars` for data manipulation, `pyarrow`, dbt, change data capture (Debezium), data quality and schema evolution, BI tools (Metabase, Grafana, Superset), event tracking/analytics pipelines, GDPR-driven data deletion and retention.

**Choosing a database**

- Decision factors: data model fit, consistency needs, read/write ratio, scale, latency, query patterns, transactions, operational burden, team familiarity, cost, managed vs self-hosted; polyglot persistence and its price; the default answer (Postgres) and the specific reasons to leave it; CAP/PACELC first look (full treatment in Stage 8).

## Stage 5 — Backend, APIs, web and testing

**How a web backend works**

- Client–server model; request/response lifecycle; WSGI vs ASGI (Gunicorn, Uvicorn, Hypercorn, workers and processes, async servers); routing, path and query parameters; middleware and the request pipeline; handlers/controllers/views; request parsing and response serialization; content types (JSON, form data, multipart, XML *(awareness)*); status codes in practice; headers; sessions vs stateless requests; cookies; CORS configuration; static files; templates and server-side rendering (Jinja2) vs JSON APIs; reverse proxy in front (Nginx/Caddy); health check endpoints; graceful shutdown; configuration via environment (12-factor app: codebase, dependencies, config, backing services, build/release/run, processes, port binding, concurrency, disposability, dev/prod parity, logs, admin processes).

**Python web frameworks**

- **FastAPI** (primary): path operations, path/query/body parameters, Pydantic models for request/response validation, response models, dependency injection (`Depends`, scopes, overrides for tests), routers and project structure, middleware, exception handlers, background tasks, lifespan events, OpenAPI/Swagger generation, security utilities (OAuth2 password flow, bearer tokens, API keys), WebSockets, async endpoints vs sync endpoints and thread pools, settings management (`pydantic-settings`), testing with `TestClient`/`httpx`.
- **Django** (know well, the other industry standard): project/app structure, settings, URL dispatcher, views (function and class-based), templates, ORM and migrations, forms, admin, authentication system, middleware, signals, management commands, static/media files, Django REST Framework (serializers, viewsets, routers, permissions, authentication classes, pagination, filtering, throttling), Django Channels *(awareness)*, Celery integration.
- **Flask** *(awareness)*: minimal app, blueprints, extensions; **Litestar**, **Starlette**, **Sanic**, **Tornado** *(awareness)*.
- Pydantic v2: models, validators (`field_validator`, `model_validator`), serialization (`model_dump`, aliases), settings, strict mode, custom types, performance.

**API design**

- REST: resources and representations, nouns not verbs, plural resource names, nesting and when to flatten, HTTP methods and idempotency, correct status codes, response envelopes vs plain, error response format (RFC 7807 Problem Details), pagination (offset/limit, cursor-based, link headers), filtering, sorting, sparse fieldsets, partial updates (`PATCH`, JSON Patch, JSON Merge Patch), versioning strategies (URL, header, query), HATEOAS *(awareness)*, Richardson maturity model *(awareness)*, caching (`ETag`, `Cache-Control`, conditional requests), rate limiting and `429` with `Retry-After`, idempotency keys for unsafe operations, bulk endpoints, long-running operations (202 + status resource), file upload/download endpoints, API-first design with OpenAPI 3 (schemas, components, examples, code generation), API documentation (Swagger UI, ReDoc), backwards compatibility and deprecation policy, API style guides, consistency across endpoints.
- GraphQL: schema definition language, types, queries, mutations, subscriptions, resolvers, arguments, fragments, variables, the N+1 problem and DataLoader, pagination (Relay connections), schema stitching/federation *(awareness)*, error handling, security (query depth/complexity limits), Strawberry/Graphene in Python, when GraphQL beats REST and when it doesn't.
- gRPC: Protocol Buffers (messages, fields, enums, `oneof`, repeated, well-known types, backwards compatibility rules), service definitions, unary vs server/client/bidirectional streaming, code generation (`grpcio-tools`), interceptors, deadlines, status codes, gRPC-Web and gateways *(awareness)*, when to use (internal service-to-service).
- Webhooks: designing outgoing webhooks (events, payload versioning, signatures with HMAC, retries with backoff, idempotency), receiving webhooks (verification, fast acknowledgment then async processing, replay protection).
- Other API styles *(awareness)*: JSON-RPC, SOAP/WSDL (legacy enterprise), OData, AsyncAPI for event-driven APIs, tRPC.

**Authentication and authorization**

- Password security: hashing with bcrypt/argon2/scrypt, salts, peppers, work factors, why not MD5/SHA-1/SHA-256 alone, password policies, breach checking *(awareness)*, password reset flows and token expiry, account enumeration prevention, rate limiting login, MFA/TOTP (`pyotp`), WebAuthn/passkeys *(awareness)*.
- Sessions: server-side sessions, session IDs in cookies, cookie attributes, session fixation, session stores (Redis), CSRF tokens and `SameSite`.
- Tokens: JWT (header/payload/signature, HS256 vs RS256/ES256, claims — `iss`, `sub`, `aud`, `exp`, `iat`, `jti` — validation, key rotation, JWKS, the `alg: none` and other attacks, where to store tokens in browsers, their stateless trade-offs), access and refresh tokens, token revocation strategies, opaque tokens and introspection, API keys (generation, hashing at rest, scoping, rotation), PASETO *(awareness)*.
- OAuth 2.0 and OpenID Connect: roles (resource owner, client, authorization server, resource server), grant types (authorization code with PKCE, client credentials, device code, deprecated implicit and password), scopes, consent, redirect URIs, state parameter, ID tokens vs access tokens, discovery documents, "Login with Google/GitHub", acting as an identity provider vs consuming one, `authlib`; identity providers (Auth0, Keycloak, Okta, AWS Cognito, Firebase Auth), SAML and SSO for enterprise *(awareness)*, SCIM *(awareness)*, LDAP/Active Directory *(awareness)*.
- Authorization models: RBAC (roles, permissions, hierarchies), ABAC (attributes and policies), ReBAC/relationship-based (Google Zanzibar idea, OpenFGA/SpiceDB *(awareness)*), ACLs, resource ownership checks, multi-tenancy isolation, policy engines (Casbin, Open Policy Agent *(awareness)*), permission checks at the right layer, admin impersonation and audit.

**Backend building blocks**

- Validation and sanitization of all input; serialization/deserialization; DTOs vs domain models.
- Configuration and secrets: environment variables, `.env` files and `python-dotenv`, `pydantic-settings`, per-environment config, feature flags (simple booleans → LaunchDarkly/Unleash *(awareness)*).
- Logging: `logging` configuration, structured JSON logs (`structlog`), log levels and what goes at each, correlation/request IDs via middleware and context vars (`contextvars`), what never to log (secrets, PII), log aggregation (Stage 7); error tracking with Sentry (`sentry-sdk`).
- Background processing: task queues (Celery with Redis/RabbitMQ — tasks, workers, routing, retries, ETA/countdown, chains/groups/chords, beat for scheduling, result backends, idempotent and small tasks; alternatives: RQ, Dramatiq, arq, Huey, Taskiq), scheduled jobs (cron, APScheduler, Celery beat), job idempotency and deduplication, dead-letter handling, long-running jobs and progress, outbox pattern (Stage 8).
- Email: transactional email providers (SendGrid, Postmark, SES, Mailgun), templates, deliverability (SPF/DKIM/DMARC), bounces and webhooks, local testing (MailHog/Mailpit).
- Files and media: multipart uploads, streaming large files, size and type validation, virus scanning *(awareness)*, storing in S3-compatible storage with presigned URLs, image processing (Pillow), thumbnails, CDN delivery, direct-to-S3 uploads from the browser.
- Caching in the application: HTTP caching headers, response caching, function-level caching (`functools.cache`, `cachetools`), Redis cache-aside, cache keys and namespaces, invalidation strategies, cache stampede protection.
- Real-time: WebSockets in FastAPI/Starlette (connection management, broadcasting, rooms, scaling with Redis pub/sub), Server-Sent Events, long polling, push notifications (FCM/APNs *(awareness)*), presence.
- Payments integration patterns *(awareness, but important)*: Stripe-style flows, idempotency keys, webhooks for state, never storing card data, PCI scope, reconciliation.
- Third-party API integration: SDKs vs raw HTTP, retries with backoff and jitter, circuit breakers (`tenacity`, `pybreaker`), timeouts always, rate-limit handling, caching responses, mocking external APIs in tests (`respx`, `responses`, VCR-style recording), API client design.
- Search features: database full-text search vs Elasticsearch; autocomplete; faceting.
- Internationalization and localization: `gettext`, locale-aware formatting, time zones and UTC storage, currencies and `decimal`, Unicode pitfalls, right-to-left *(awareness)*.
- Date and time handling: always store UTC, timezone conversion at the edges, DST bugs, `zoneinfo`, ISO 8601, recurring events (RRULE *(awareness)*), calendars.
- Money: integer minor units or `Decimal`, rounding rules, currencies, exchange rates.
- Data export/import: CSV/Excel generation (`openpyxl`), streaming responses, background report generation, PDF generation (WeasyPrint/ReportLab *(awareness)*).
- Admin and operations endpoints: health/readiness/liveness, metrics endpoint, version endpoint, maintenance mode, feature toggles.
- Server-side rendering with Jinja2 and HTMX as a lightweight alternative to a JS frontend *(awareness)*.

**Frontend (TypeScript track, enough for full-stack work)**

- HTML: semantic elements, forms and inputs, accessibility (ARIA roles, labels, focus management, keyboard navigation, contrast), meta tags, SEO basics.
- CSS: selectors and specificity, cascade and inheritance, box model, display modes, positioning, flexbox, grid, responsive design and media queries, units (`rem`, `em`, `%`, `vw`), CSS variables, transitions and animations, pseudo-classes/elements, Tailwind CSS, CSS modules, BEM *(awareness)*, Sass *(awareness)*, dark mode.
- JavaScript: syntax, `let`/`const`, types and coercion, equality, functions and arrow functions, `this` and binding, prototypes and classes, closures, scope and hoisting, destructuring, spread/rest, template literals, modules (`import`/`export`), arrays and their methods (`map`, `filter`, `reduce`, `find`, `some`, `every`, `flat`), objects and `Object` methods, `Map`/`Set`, iterators and generators, promises, `async`/`await`, the event loop (call stack, task queue, microtasks), `fetch` and error handling, JSON, DOM (selecting, creating, modifying elements, events, bubbling and delegation), browser storage (localStorage, sessionStorage, cookies, IndexedDB), `Date` and `Intl`, regular expressions, error handling, ES versions and transpilation, `package.json`, npm/pnpm/yarn, semantic versioning and lockfiles, Node.js basics (modules, `fs`, running scripts, the Node event loop, Express as a reference).
- TypeScript: type annotations, inference, interfaces vs type aliases, union and intersection types, literal types, enums, generics, utility types (`Partial`, `Pick`, `Omit`, `Record`, `ReturnType`), type narrowing and guards, `unknown` vs `any`, discriminated unions, `never`, function types, optional chaining and nullish coalescing, `strict` mode, declaration files, `tsconfig.json`, Zod for runtime validation, type-safe API clients (generated from OpenAPI).
- React: components, JSX, props, state, `useState`, `useEffect` (and its pitfalls — dependencies, cleanup), `useRef`, `useMemo`, `useCallback`, `useContext`, `useReducer`, custom hooks, rendering and reconciliation, keys, lists, conditional rendering, controlled vs uncontrolled forms, lifting state up, composition, error boundaries, portals, React Router (routes, params, nested layouts, loaders), data fetching and caching (TanStack Query: queries, mutations, invalidation, optimistic updates), forms (React Hook Form + Zod), state management (local state → context → Zustand/Redux Toolkit; when each is needed), component libraries (shadcn/ui, MUI, Radix), Suspense and lazy loading, performance (memoization, virtualization, profiling with DevTools), testing (Vitest/Jest, React Testing Library, Playwright), accessibility in React.
- Next.js: file-based routing (App Router), server components vs client components, server actions, data fetching, SSR vs SSG vs ISR vs CSR and when each applies, API routes, middleware, image and font optimization, metadata and SEO, environment variables, deployment (Vercel or self-hosted).
- Build tooling: Vite, bundling, tree shaking, code splitting, source maps, ESLint, Prettier, environment variables in the browser, asset handling.
- Browser fundamentals: how browsers render (parsing, DOM/CSSOM, layout, paint, composite), critical rendering path, Core Web Vitals (LCP, INP, CLS), lazy loading, caching, service workers and PWAs *(awareness)*, DevTools (Elements, Console, Network, Performance, Application, Lighthouse).
- Frontend security: XSS (stored, reflected, DOM-based) and escaping, CSRF, Content Security Policy, same-origin policy, CORS from the client side, clickjacking and `X-Frame-Options`, secure cookie handling, token storage trade-offs, dependency vulnerabilities, Subresource Integrity *(awareness)*.
- Alternatives to know by name *(awareness)*: Vue, Svelte, Angular, SolidJS, HTMX, mobile (React Native, Flutter), desktop (Electron, Tauri), WebAssembly.

**Testing (all levels)**

- Test pyramid and test trophy; unit vs integration vs end-to-end vs contract vs smoke vs regression vs acceptance vs performance tests; what each catches and costs.
- Unit testing with `pytest` in depth (fixtures, factories, parametrization, markers, plugins), test doubles (dummy, stub, spy, mock, fake) and when mocking becomes harmful, dependency injection to make code testable, testing time (`freezegun`/`time-machine`) and randomness, testing exceptions and edge cases, test naming and organization, test isolation and order independence, flaky tests and their causes.
- Integration testing: against a real database (per-test transactions, `testcontainers-python`, Docker Compose test environments), testing Celery tasks, testing with Redis, API tests with `httpx`/`TestClient`, seed data and factories (`factory_boy`, `polyfactory`), golden/snapshot tests (`syrupy`).
- End-to-end: Playwright (browser automation, selectors, waits, fixtures, tracing), Selenium *(awareness)*, Cypress *(awareness)*.
- Contract testing: consumer-driven contracts (Pact), schema validation against OpenAPI (`schemathesis`), API compatibility checks.
- Property-based testing with Hypothesis; mutation testing (`mutmut`) *(awareness)*; fuzzing *(awareness)*.
- Test-driven development (red/green/refactor), behavior-driven development (Gherkin, `behave`/`pytest-bdd`) *(awareness)*, characterization tests for legacy code.
- Load and performance testing: Locust, k6; p50/p95/p99 latency; throughput; finding bottlenecks.
- Coverage (`pytest-cov`, branch coverage, what 100% does not mean), test speed and parallelism (`pytest-xdist`), test data management, testing in CI, test environments, quarantining flaky tests.

**Deployment basics (introduced here, full treatment in Stage 7)**

- Running under Gunicorn/Uvicorn with workers, process managers (systemd), reverse proxy with Nginx/Caddy and TLS, environment-based configuration, platform-as-a-service deployment (Railway, Render, Fly.io, Heroku-style), Docker image for the app, GitHub Actions running tests and lint on pull requests, domain and DNS setup, basic monitoring and error alerts.

## Stage 6 — Software design and architecture

**Code-level design**

- Readability: naming (intention-revealing, consistent vocabulary, no abbreviations, boolean names), function size and single purpose, argument count and parameter objects, avoiding flags/boolean parameters, avoiding side effects, command–query separation, comments that explain why, self-documenting code, consistent formatting, vertical ordering, no dead or commented-out code, magic numbers to named constants, guard clauses and early returns, avoiding deep nesting, positive conditionals, exceptions over error codes, null handling (`Optional`, null object pattern), immutability by default.
- Code smells: long method, large class, long parameter list, duplicated code, divergent change, shotgun surgery, feature envy, data clumps, primitive obsession, switch statements on type, parallel inheritance hierarchies, lazy class, speculative generality, temporary field, message chains, middle man, inappropriate intimacy, incomplete library class, data class, refused bequest, comments as deodorant, god object, anemic domain model.
- Refactoring catalog: extract/inline function, extract/inline variable, rename, change function declaration, introduce parameter object, combine functions into class/transform, split phase, encapsulate record/collection, replace primitive with object, replace temp with query, extract/inline class, hide delegate, move function/field, split loop, replace loop with pipeline, remove dead code, decompose conditional, consolidate conditional, replace nested conditional with guard clauses, replace conditional with polymorphism, introduce special case (null object), introduce assertion, separate query from modifier, parameterize function, remove flag argument, preserve whole object, replace parameter with query, remove setting method, replace constructor with factory function, replace function with command, pull up/push down method and field, replace subclass/superclass with delegate, collapse hierarchy, remove subclass; refactoring safely with tests and small steps; IDE-assisted refactoring; the boy-scout rule; refactoring vs rewriting.
- Principles: SOLID (single responsibility, open/closed, Liskov substitution, interface segregation, dependency inversion — with Python examples using protocols and injection), DRY and its limits (duplication vs wrong abstraction, rule of three), KISS, YAGNI, separation of concerns, principle of least astonishment, law of Demeter, composition over inheritance, program to an interface, encapsulation and information hiding, high cohesion and low coupling (types of coupling: content, common, control, stamp, data, message; afferent/efferent coupling, instability), dependency direction, stable abstractions, fail fast, defensive programming vs design by contract (preconditions, postconditions, invariants), make illegal states unrepresentable (types, enums, dataclasses), tell don't ask, convention over configuration, explicit over implicit, pure core/impure shell (functional core, imperative shell), idempotency as a design property, deep modules vs shallow modules (Ousterhout), complexity as the enemy, information leakage, temporal decomposition, pass-through methods, general-purpose vs special-purpose modules, design it twice, strategic vs tactical programming.
- Design patterns — Gang of Four: *Creational*: Factory Method, Abstract Factory, Builder, Prototype, Singleton (and its problems, module-level instances in Python). *Structural*: Adapter, Bridge, Composite, Decorator (vs Python decorators), Facade, Flyweight, Proxy. *Behavioral*: Chain of Responsibility, Command, Interpreter *(awareness)*, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor. For each: the problem it solves, the structure, the Python-idiomatic version (first-class functions often replace Strategy/Command), when it is over-engineering.
- Patterns beyond GoF: Repository, Unit of Work, Identity Map, Data Mapper vs Active Record, Service Layer, Specification, Null Object, Value Object, Entity, Aggregate, Domain Event, Dependency Injection (constructor, setter, interface) and DI containers (`dependency-injector`, FastAPI `Depends`), Inversion of Control, Plugin architecture and entry points, Registry, Pipeline/Middleware, Result/Either types vs exceptions, Retry/Circuit Breaker/Bulkhead (resilience patterns), Object Pool, Lazy Initialization, Event Aggregator, Saga (Stage 8), Outbox (Stage 8), Strangler Fig, Anti-Corruption Layer, Backend-for-Frontend, Feature Toggle, Branch by Abstraction, Parallel Change (expand/contract), Dark Launching.
- Anti-patterns: god class, spaghetti code, lava flow, golden hammer, premature optimization, premature abstraction, cargo cult, copy-paste programming, magic strings, boat anchor, accidental complexity, big ball of mud, distributed monolith, anemic domain model, service locator misuse, leaky abstraction, circular dependencies, tight coupling to frameworks, over-mocking, hidden global state.
- Error handling design: exceptions vs result types, exception hierarchies per layer, translating exceptions at boundaries, error boundaries, what to log and where, user-facing vs internal errors, retryable vs permanent errors, failing fast vs degrading gracefully, validation at the edges, invariants inside.
- API and library design: designing for the caller, good defaults, progressive disclosure, consistency, backwards compatibility, semantic versioning, deprecation cycles, documentation as part of the API, minimal public surface, configuration vs code.
- Concurrency design: avoiding shared mutable state, immutability, message passing, actor model *(awareness)*, async boundaries, thread-safety documentation.

**Architecture**

- What architecture is: the decisions that are expensive to change; quality attributes (performance, scalability, availability, reliability, resilience, maintainability, modifiability, testability, deployability, security, observability, usability, cost) and how every decision trades one against another; fitness functions *(awareness)*; the architect's role vs the developer's.
- Layered architecture (presentation, application, domain, infrastructure/persistence), strict vs relaxed layering, why layers leak, transaction script vs domain model.
- Hexagonal architecture (ports and adapters), Onion architecture, Clean Architecture — dependency rule (dependencies point inward), entities, use cases/interactors, interface adapters, frameworks and drivers, primary vs secondary adapters, the main/composition root, testing each ring in isolation; how to structure a Python project this way (package per layer or per feature, `domain/`, `application/`, `infrastructure/`, `interfaces/`).
- Domain-Driven Design — strategic: domain, subdomains (core, supporting, generic), ubiquitous language, bounded contexts, context mapping (shared kernel, customer–supplier, conformist, anti-corruption layer, open host service, published language, separate ways, partnership), event storming and domain discovery, big picture vs design-level modeling. Tactical: entities, value objects, aggregates and aggregate roots (consistency boundaries, one aggregate per transaction, referencing by ID), domain events, repositories, factories, domain services vs application services, modules, specifications, invariants, when tactical DDD is overkill (CRUD apps).
- CQRS: separating command and query models, read models and projections, when it pays off; event sourcing: events as the source of truth, event store, replaying, snapshots, projections, versioning events, pros and real costs; event-driven architecture inside a monolith (in-process domain events, event bus).
- Monolith, modular monolith, microservices, serverless, service-based architecture, space-based *(awareness)*, microkernel/plugin, pipeline/pipes-and-filters, event-driven, client-server, peer-to-peer *(awareness)*, big data/lambda/kappa *(awareness)*; the modular monolith as the default (module boundaries, internal APIs, enforcing boundaries with import linters, shared database with schema ownership, how to extract a service later).
- Monolith vs microservices trade-offs: team size and Conway's law, deployment independence, technology heterogeneity, fault isolation, data consistency, operational complexity, latency, testing, cost; the distributed monolith anti-pattern; when to split and when to merge back.
- Frontend architecture: component hierarchy, container/presentational, state ownership, colocation, feature folders, design systems, micro-frontends *(awareness)*, BFF pattern.
- Data architecture decisions: database per module/service, shared database, read replicas, caching layers, search indexes, event logs, data ownership, reporting databases.
- Integration styles: shared database, file transfer, RPC, messaging (Enterprise Integration Patterns vocabulary: message channel, message router, translator, endpoint, content-based router, splitter/aggregator, dead letter channel, correlation identifier, request–reply, publish–subscribe, competing consumers, idempotent receiver).
- Evolutionary architecture: incremental change, reversible decisions, last responsible moment, fitness functions, strangler fig migrations, branch by abstraction, parallel run, feature flags for architecture changes.
- Architecture documentation and communication: C4 model (system context, container, component, code diagrams), deployment diagrams, sequence diagrams, state diagrams, ER diagrams, data-flow diagrams, UML essentials (class, sequence, activity, state), arc42 template *(awareness)*, Architecture Decision Records (context, decision, consequences, status), design documents and RFCs (problem, goals, non-goals, proposal, alternatives, risks, rollout), diagrams-as-code (Mermaid, PlantUML, Structurizr), writing for reviewers, presenting trade-offs, technical debt (deliberate vs accidental, debt register, paying it down, explaining it to stakeholders).
- Reading and understanding codebases: finding entry points, following one request end to end, mapping dependencies, reading tests as documentation, using `grep`/IDE navigation, dependency graphs (`pydeps`), identifying the architecture style, spotting boundaries and leaks, writing an architecture summary of someone else's system.
- Requirements and analysis: functional vs non-functional requirements, user stories, use cases, acceptance criteria, constraints, assumptions, stakeholder analysis, prioritization (MoSCoW), scoping, estimating size and risk, prototypes and spikes, translating business rules into a domain model.
- Security by design: threat modeling (STRIDE, attack trees), trust boundaries, least privilege, defense in depth, secure defaults, input validation at boundaries, secrets handling, auditability, privacy by design (data minimization, retention).
- Performance by design: identifying hot paths, asymptotic vs constant factors, caching layers, batching, async I/O, connection pooling, pagination, avoiding N+1, lazy vs eager, precomputation and materialized views, back-of-envelope estimation, profiling before optimizing.
- Build vs buy vs open source; vendor lock-in; licensing (MIT, Apache 2.0, GPL/AGPL implications, commercial) *(awareness)*; total cost of ownership.

## Stage 7 — Infrastructure, DevOps, cloud and security

**Docker and containers**

- Concepts: containers vs virtual machines, Linux namespaces and cgroups (what isolates what), images vs containers, image layers and the build cache, union file systems, registries (Docker Hub, GHCR, ECR), tags and digests, OCI standard, container runtimes (containerd, runc) *(awareness)*, rootless containers *(awareness)*.
- Dockerfile: `FROM`, `RUN`, `COPY` vs `ADD`, `WORKDIR`, `ENV`, `ARG`, `EXPOSE`, `CMD` vs `ENTRYPOINT` (shell vs exec form), `USER`, `HEALTHCHECK`, `VOLUME`, `LABEL`, layer ordering for cache efficiency, multi-stage builds, minimal base images (`python:3.x-slim`, distroless, Alpine and its musl pitfalls), `.dockerignore`, non-root users, pinning versions, reproducible builds, image size optimization, BuildKit and build secrets, build arguments vs runtime env, `uv`/`pip` caching in images, compiling wheels in a builder stage.
- CLI: `build`, `run` (`-p`, `-v`, `-e`, `--env-file`, `--name`, `--rm`, `-d`, `-it`, `--network`), `ps`, `logs`, `exec`, `stop`/`kill`/`rm`, `images`, `rmi`, `pull`/`push`, `tag`, `inspect`, `stats`, `system prune`, `cp`.
- Networking: bridge, host, none, user-defined networks, DNS between containers, port publishing, `host.docker.internal`.
- Storage: bind mounts vs named volumes vs tmpfs, data persistence, permissions issues, backups of volumes.
- Docker Compose: `services`, `build`, `image`, `ports`, `volumes`, `environment`, `env_file`, `depends_on` (and `condition: service_healthy`), `healthcheck`, `networks`, `profiles`, override files, `up`/`down`/`logs`/`exec`/`ps`, local dev environment (app + Postgres + Redis + worker + mail catcher), hot reload with mounts.
- Debugging containers: entering a container, inspecting layers (`dive`), reading logs, resource limits, exit codes, OOM kills, init processes and signal handling (`tini`), zombie processes, time zones and locales in containers.
- Security: image scanning (Trivy, Grype), SBOMs, minimal images, non-root, read-only file systems, dropping capabilities, secrets never in images or env in the Dockerfile, signing images (cosign) *(awareness)*.
- Alternatives and related: Podman, Buildah, Docker Desktop vs OrbStack/Colima, devcontainers, Testcontainers.

**CI/CD**

- Concepts: continuous integration (every push builds and tests), continuous delivery (always deployable) vs continuous deployment (auto-deploy), pipelines as code, stages and jobs, artifacts, caching dependencies, parallel jobs and matrices, environments and approvals, secrets in CI, ephemeral environments/preview deployments, build reproducibility, pipeline speed and flakiness, trunk-based development vs Git flow vs GitHub flow, branch protection and required checks, release branches, hotfixes.
- GitHub Actions: workflows, triggers (`push`, `pull_request`, `schedule`, `workflow_dispatch`, `release`), jobs, steps, runners (hosted vs self-hosted), actions from the marketplace (`checkout`, `setup-python`, cache, `docker/build-push-action`), matrix builds, service containers (Postgres in CI), environment variables and secrets, environments with protection rules, reusable workflows and composite actions, concurrency groups, permissions and `GITHUB_TOKEN`, OIDC to cloud providers (no long-lived keys), caching Docker layers, uploading artifacts and test reports, status badges. GitLab CI, Jenkins, CircleCI, Azure Pipelines, Bitbucket Pipelines *(awareness)*.
- Release engineering: semantic versioning, tags and releases, changelogs (conventional commits → automated changelog), release notes, versioning APIs and images, build once deploy many, promotion through environments.
- Deployment strategies: recreate, rolling, blue/green, canary, A/B *(awareness)*, feature flags and dark launches, rollback and roll-forward, database migrations in a deployment (backwards-compatible migrations, expand/contract, running migrations as a job), zero-downtime deployments, health checks gating traffic, smoke tests after deploy.
- GitOps *(awareness)*: Argo CD, Flux; declarative desired state in Git.
- Code quality gates: linting, type checking, test coverage thresholds, security scanning (SAST/DAST/dependency scanning), license checks, pre-commit hooks mirrored in CI.

**Cloud computing (AWS vocabulary; map to Azure/GCP equivalents)**

- Fundamentals: regions and availability zones, edge locations, the shared responsibility model, IaaS vs PaaS vs SaaS vs FaaS, pay-as-you-go pricing, free tiers, budgets and billing alerts, tagging, accounts and organizations, the console vs CLI vs SDK vs IaC, well-architected pillars (operational excellence, security, reliability, performance efficiency, cost optimization, sustainability).
- Compute: EC2 (instance types and families, AMIs, user data, key pairs, security groups, elastic IPs, auto scaling groups, launch templates, spot/reserved/on-demand/savings plans), containers (ECS with Fargate or EC2, task definitions, services; EKS), serverless (Lambda — triggers, cold starts, limits, layers, concurrency; API Gateway; Step Functions *(awareness)*), App Runner / Elastic Beanstalk / Lightsail as simpler options, Azure App Service / Google Cloud Run equivalents.
- Storage: S3 (buckets, objects, prefixes, storage classes, lifecycle policies, versioning, presigned URLs, bucket policies, encryption, static website hosting, event notifications, Transfer Acceleration *(awareness)*), EBS volumes and snapshots, EFS (shared file system), Glacier, backup services.
- Databases: RDS and Aurora (Postgres/MySQL — Multi-AZ, read replicas, automated backups, parameter groups, maintenance windows), ElastiCache (Redis/Memcached), DynamoDB, DocumentDB, Neptune (graph), OpenSearch Service, Timestream *(awareness)*, Redshift *(awareness)*, Database Migration Service *(awareness)*.
- Networking: VPC, subnets (public/private), route tables, internet gateway, NAT gateway, security groups (stateful) vs network ACLs (stateless), Elastic Load Balancing (ALB for HTTP, NLB for TCP, target groups, health checks, listeners and rules, sticky sessions), Route 53 (hosted zones, record types, routing policies, health checks), CloudFront (CDN, origins, behaviors, caching, invalidation, signed URLs), ACM certificates, VPC peering and Transit Gateway *(awareness)*, VPN and Direct Connect *(awareness)*, PrivateLink/VPC endpoints, bastion hosts and Session Manager.
- Identity and security: IAM (users, groups, roles, policies — identity vs resource based, policy evaluation, least privilege, permission boundaries *(awareness)*), instance profiles and task roles instead of access keys, STS and assume-role, MFA, Secrets Manager and Parameter Store, KMS (keys, envelope encryption), CloudTrail (audit), Config *(awareness)*, GuardDuty/Security Hub *(awareness)*, WAF and Shield, Cognito (user pools).
- Messaging and integration: SQS (standard vs FIFO, visibility timeout, dead-letter queues, long polling), SNS (topics, fan-out), EventBridge (event bus, rules, schedules), Kinesis (streams, firehose) *(awareness)*, Amazon MQ *(awareness)*, SES (email).
- Observability services: CloudWatch (metrics, logs, alarms, dashboards, Logs Insights), X-Ray (tracing), CloudWatch Agent.
- Developer tools: CLI configuration and profiles, `boto3` (clients vs resources, pagination, waiters, error handling, credentials chain), CloudFormation/CDK *(awareness)*, CodeBuild/CodePipeline *(awareness)*, ECR.
- Cost management: right-sizing, auto scaling, spot instances, reserved capacity, storage tiering, data transfer costs (the hidden one), NAT gateway costs, cost explorer, budgets, tagging strategy, FinOps basics.
- Multi-cloud and hybrid *(awareness)*: portability vs using managed services, egress costs, Kubernetes as an abstraction layer.

**Infrastructure as Code**

- Concepts: declarative vs imperative, idempotency, desired state, drift, state management, plan/apply workflow, modules and reuse, environments (dev/staging/prod) with the same code, secrets in IaC, policy as code *(awareness)*, immutable infrastructure, configuration management vs provisioning.
- Terraform / OpenTofu: providers, resources, data sources, variables and outputs, locals, state (local vs remote backends in S3 with DynamoDB locking), workspaces, modules (writing and consuming, registry), `init`/`plan`/`apply`/`destroy`/`import`/`state` commands, lifecycle rules, `count`/`for_each`, conditionals, dependencies (implicit and explicit), provisioners (and why to avoid them), `terraform fmt`/`validate`, testing (`terratest`, native tests), Terragrunt *(awareness)*, Terraform Cloud/Atlantis *(awareness)*, drift detection, refactoring state (`moved` blocks), sensitive values.
- Alternatives: Pulumi (IaC in Python), AWS CDK, CloudFormation, Bicep/ARM (Azure), Crossplane *(awareness)*.
- Configuration management: Ansible (inventory, playbooks, modules, roles, idempotency, variables, templates with Jinja2, vault, ad-hoc commands), when Ansible vs Terraform vs Docker images; Chef/Puppet/Salt *(awareness)*.
- Image building: Packer *(awareness)*; cloud-init.

**Kubernetes**

- Why it exists and when not to use it; declarative desired state and reconciliation loops; control plane (API server, etcd, scheduler, controller manager) vs worker nodes (kubelet, kube-proxy, container runtime).
- Core objects: Pod (containers, init containers, sidecars, pod lifecycle and phases, restart policies), ReplicaSet, Deployment (rolling updates, revision history, rollback, strategies), StatefulSet (stable identity, persistent storage, ordered rollout), DaemonSet, Job and CronJob, Namespace, Labels and selectors, Annotations.
- Networking: Service types (ClusterIP, NodePort, LoadBalancer, ExternalName, headless), cluster DNS and service discovery, Ingress and ingress controllers (NGINX Ingress, Traefik), Gateway API *(awareness)*, NetworkPolicies, CNI plugins *(awareness: Calico, Cilium)*, service mesh (Istio, Linkerd — mTLS, traffic shaping, observability; when it's worth it).
- Configuration and secrets: ConfigMaps (env vars, mounted files), Secrets (base64, not encryption; encryption at rest; External Secrets Operator; sealed secrets), environment variable injection, downward API *(awareness)*.
- Storage: Volumes, PersistentVolumes, PersistentVolumeClaims, StorageClasses, dynamic provisioning, access modes, CSI drivers *(awareness)*, stateful workloads and whether to run databases in Kubernetes.
- Scheduling and resources: resource requests and limits, QoS classes, OOMKilled, CPU throttling, node selectors, affinity/anti-affinity, taints and tolerations, pod disruption budgets, priority classes *(awareness)*, topology spread *(awareness)*.
- Health and scaling: liveness, readiness and startup probes, Horizontal Pod Autoscaler (CPU/memory/custom metrics), Vertical Pod Autoscaler *(awareness)*, Cluster Autoscaler/Karpenter *(awareness)*, KEDA for event-driven scaling *(awareness)*, graceful termination and `preStop` hooks, `terminationGracePeriodSeconds`.
- Access and security: `kubeconfig`, contexts, RBAC (Roles, ClusterRoles, bindings, ServiceAccounts), Pod Security Standards, security contexts (non-root, read-only root FS, capabilities), image pull secrets, admission controllers and policy engines (Kyverno, OPA Gatekeeper) *(awareness)*, secrets management integration with cloud KMS.
- Tooling: `kubectl` (`get`, `describe`, `logs`, `exec`, `port-forward`, `apply`, `delete`, `rollout`, `top`, `explain`, `-o yaml/json/wide`, labels/selectors, contexts and namespaces), YAML manifests and their structure (`apiVersion`, `kind`, `metadata`, `spec`, `status`), Helm (charts, values, templates, releases, repositories, `install`/`upgrade`/`rollback`, dependencies, writing a chart for your app), Kustomize (bases and overlays), `k9s`, Lens *(awareness)*, `stern` for logs *(awareness)*, local clusters (kind, minikube, k3s/k3d, Docker Desktop), managed clusters (EKS, GKE, AKS) and their add-ons.
- Operations: debugging pods (CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, probe failures), events, ephemeral debug containers, resource quotas and limit ranges, multi-tenancy with namespaces, cluster upgrades *(awareness)*, backup (Velero) *(awareness)*, operators and CRDs (the operator pattern; using operators for Postgres, Kafka, Redis), cost visibility.
- Alternatives to Kubernetes: Docker Swarm *(awareness)*, Nomad *(awareness)*, ECS, Cloud Run, PaaS — knowing when a simpler option is right.

**Observability and operations**

- The three pillars and beyond: logs, metrics, traces, plus events, profiles, and real-user monitoring *(awareness)*; monitoring vs observability; cardinality.
- Logging: structured logs (JSON), log levels, correlation IDs, context propagation, centralized aggregation and shipping (Fluent Bit/Fluentd, Vector, Promtail), storage and querying (Loki + Grafana, Elasticsearch + Kibana, CloudWatch Logs, Datadog, Splunk *(awareness)*), retention and cost, log sampling, sensitive data redaction, log-based alerts.
- Metrics: types (counter, gauge, histogram, summary), labels/dimensions and cardinality limits, pull vs push models, Prometheus (exposition format, scraping, PromQL — `rate`, `increase`, `histogram_quantile`, `sum by`, recording rules, alerting rules, Alertmanager, service discovery, federation *(awareness)*, long-term storage with Thanos/Mimir/VictoriaMetrics *(awareness)*), exporters (node, Postgres, Redis, blackbox), StatsD *(awareness)*, OpenMetrics, instrumenting Python (`prometheus-client`), RED method (rate, errors, duration) for services, USE method (utilization, saturation, errors) for resources, the four golden signals (latency, traffic, errors, saturation), percentiles and why averages lie, Grafana (data sources, dashboards, panels, variables, alerting, annotations), dashboard design.
- Tracing: distributed tracing concepts (trace, span, parent/child, context propagation, W3C Trace Context headers, baggage), OpenTelemetry (API vs SDK, auto-instrumentation for Python/FastAPI/SQLAlchemy/requests, exporters, the Collector — receivers/processors/exporters, sampling strategies head vs tail), backends (Jaeger, Tempo, Zipkin, Honeycomb, Datadog APM, AWS X-Ray), exemplars linking metrics to traces, trace-based debugging of latency.
- Alerting and on-call: SLIs, SLOs, SLAs, error budgets and burn-rate alerts, symptom-based vs cause-based alerts, alert fatigue, severity levels, paging vs ticketing, on-call rotations and handoffs, runbooks linked from alerts, escalation, PagerDuty/Opsgenie *(awareness)*, status pages.
- Incident management: detection, triage, roles (incident commander, communications), mitigation first, timelines, communication templates, blameless postmortems (timeline, root causes, contributing factors, action items), incident review culture, chaos engineering and game days.
- Performance engineering: load testing (Locust, k6, Gatling *(awareness)*), test types (load, stress, spike, soak), defining realistic scenarios, throughput and latency percentiles, bottleneck analysis (CPU, memory, I/O, database, network, locks), profiling in production (`py-spy`, continuous profiling with Pyroscope/Parca *(awareness)*), capacity planning, caching and connection pooling effects, benchmarking methodology and pitfalls.
- Reliability patterns: timeouts everywhere, retries with exponential backoff and jitter and retry budgets, idempotency for safe retries, circuit breakers, bulkheads, load shedding, rate limiting and throttling, backpressure, graceful degradation and fallbacks, health checks (shallow vs deep), graceful shutdown and connection draining, redundancy and failover, multi-AZ, disaster recovery (RPO/RTO, backup and restore testing, pilot light/warm standby/active-active *(awareness)*), capacity headroom, dependency isolation, fail-open vs fail-closed.
- Linux server operations in production: systemd service files for apps and workers, Nginx/Caddy as reverse proxy (config, upstreams, TLS termination, gzip, caching, rate limiting, static files), certificates with Let's Encrypt/certbot and auto-renewal, firewall (`ufw`/security groups), SSH hardening (keys only, no root, fail2ban), unattended security updates, log rotation (`logrotate`), disk and memory monitoring, swap, time sync, backups and restore drills, cron jobs, user management and `sudo`, hardening checklists (CIS benchmarks *(awareness)*).

**Security**

- Foundations: CIA triad (confidentiality, integrity, availability), authentication vs authorization vs accounting, attack surface, threat actors, defense in depth, least privilege, zero trust *(awareness)*, secure by default, security vs usability trade-offs, responsible disclosure and bug bounties *(awareness)*.
- Cryptography for engineers: encoding vs hashing vs encryption vs signing, symmetric encryption (AES-GCM, modes, nonces/IVs, authenticated encryption), asymmetric (RSA, elliptic curves, key exchange, Diffie-Hellman idea), hashing (SHA-2, SHA-3, BLAKE2; collisions; HMAC for authentication), password hashing (bcrypt, scrypt, argon2), key derivation, digital signatures, certificates and PKI, TLS in practice, randomness (`secrets` not `random`), key management and rotation, envelope encryption, encryption at rest and in transit, never rolling your own crypto, Python `cryptography` library, `hashlib`, `hmac`, JWT signing algorithms.
- Web application security — OWASP Top 10 and beyond: injection (SQL, NoSQL, command, LDAP, template injection), broken authentication, sensitive data exposure, XML external entities, broken access control (IDOR, privilege escalation, missing function-level checks), security misconfiguration, cross-site scripting (stored, reflected, DOM), insecure deserialization (`pickle`, YAML `load`), using components with known vulnerabilities, insufficient logging and monitoring, server-side request forgery (SSRF), CSRF, open redirects, clickjacking, mass assignment, race conditions (TOCTOU), path traversal, file upload attacks, HTTP parameter pollution *(awareness)*, business logic flaws, rate limiting and brute force, credential stuffing, session management flaws, security headers (CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), input validation and output encoding, parameterized queries, safe templating (autoescape), secure file handling, API security (OWASP API Top 10: broken object-level authorization, excessive data exposure, lack of resources and rate limiting, mass assignment, improper asset management).
- Secrets management: never in code or Git (and how to purge if leaked, `git-secrets`/`gitleaks`/`trufflehog`), environment variables and their limits, Vault, AWS Secrets Manager/Parameter Store, SOPS with age/KMS, Kubernetes secrets and External Secrets, rotation, short-lived credentials and OIDC, service accounts, `.env` hygiene, secrets in CI.
- Supply chain security: lockfiles and pinning, dependency vulnerability scanning (`pip-audit`, `safety`, `npm audit`, Dependabot, Renovate, Snyk *(awareness)*), typosquatting, SBOMs (CycloneDX/SPDX), image scanning (Trivy), signing artifacts (Sigstore/cosign) *(awareness)*, SLSA levels *(awareness)*, reviewing dependencies before adding, minimizing dependencies, private package indexes.
- Application security practice: threat modeling (STRIDE per component, data-flow diagrams, trust boundaries, attack trees, risk rating), secure code review checklists, SAST (Bandit for Python, Semgrep, CodeQL), DAST (OWASP ZAP), dependency scanning, secret scanning, penetration testing basics and the mindset (Burp Suite *(awareness)*, PortSwigger-style labs), security testing in CI, security champions *(awareness)*, security requirements in design docs.
- Infrastructure and cloud security: IAM least privilege, no long-lived keys, network segmentation (private subnets, security groups), encryption everywhere, TLS everywhere including internal (mTLS), WAF, DDoS protection, bastion/SSM access, audit logging (CloudTrail), hardened images, patching, container security (non-root, read-only, scanning, runtime security — Falco *(awareness)*), Kubernetes security (RBAC, network policies, pod security, secrets encryption), backups and immutability against ransomware, logging and alerting on security events, incident response plan.
- Privacy and compliance *(awareness, know the vocabulary)*: PII and sensitive data classification, GDPR (lawful basis, data subject rights, right to erasure, data minimization, DPAs, breach notification), CCPA, data residency, retention and deletion policies, anonymization vs pseudonymization, consent management, audit trails, SOC 2, ISO 27001, PCI DSS (payment card scope), HIPAA (health), what engineers must build to support each (deletion jobs, export, access logs, encryption, least privilege).

## Stage 8 — Distributed systems, messaging, microservices and system design

**Distributed systems fundamentals**

- Why distribute (scale, availability, latency/geography, isolation, team autonomy) and why it is hard (partial failure, unreliable networks, no global clock, independent failure, concurrency); the eight fallacies of distributed computing; the two generals and Byzantine generals problems *(awareness)*.
- Consistency and availability: CAP theorem (and its correct reading), PACELC, consistency models (strong/linearizable, sequential, causal, read-your-writes, monotonic reads, eventual), availability measured in nines, latency vs consistency trade-offs, consistency in practice (what Postgres, Dynamo-style stores, Cassandra and Spanner each give).
- Replication: single-leader (sync vs async, replication lag, failover, split brain), multi-leader (conflict resolution, CRDTs *(awareness)*), leaderless (quorums, `W + R > N`, read repair, anti-entropy, sloppy quorums and hinted handoff), replication logs (statement, WAL shipping, logical/row-based), change data capture.
- Partitioning/sharding: by key range vs hash, consistent hashing and virtual nodes, hot spots and skew, rebalancing strategies, request routing (client-side, proxy, coordination service), secondary indexes in partitioned systems (local vs global), cross-shard queries and transactions, choosing a shard key, re-sharding.
- Transactions across machines: atomic commit, two-phase commit (and blocking, coordinator failure), three-phase commit *(awareness)*, distributed transactions vs sagas, XA *(awareness)*, isolation in distributed databases, Spanner's TrueTime *(awareness)*, Calvin *(awareness)*.
- Consensus and coordination: the problem (agreement under failure), FLP impossibility *(awareness)*, Paxos (idea), Raft (leader election, log replication, safety; walk through the paper), ZAB (ZooKeeper), where consensus appears (etcd, ZooKeeper, Consul, Kafka's KRaft), leader election, distributed locks and leases, fencing tokens, membership and failure detection (heartbeats, gossip, phi accrual *(awareness)*), service discovery.
- Time and order: physical clocks and NTP, clock skew and monotonic clocks, timeouts and their tuning, logical clocks (Lamport timestamps, vector clocks, hybrid logical clocks *(awareness)*), causality, happens-before, total vs partial order, last-write-wins and lost updates, version vectors, idempotency and deduplication, unique ID generation at scale (UUIDv4/v7, ULID, Snowflake, database sequences, ticket servers).
- Delivery guarantees: at-most-once, at-least-once, exactly-once (and what it really means — idempotent consumers + deduplication + transactional outbox), ordering guarantees, duplicate handling, dead-letter handling, poison messages, message expiry.
- Patterns for reliability across services: timeouts, retries with backoff and jitter, retry storms and retry budgets, circuit breaker, bulkhead, load shedding, rate limiting, backpressure, queue-based load leveling, cache fallback, graceful degradation, chaos engineering (fault injection, kill switches, game days), the saturation and cascading failure dynamics.
- Data processing at scale *(awareness, know the vocabulary)*: batch (MapReduce model, Hadoop, Spark — RDDs/DataFrames, shuffles), stream processing (Kafka Streams, Flink, Spark Structured Streaming — windows, watermarks, event time vs processing time, exactly-once state), dataflow and DAG schedulers, lambda vs kappa architecture.
- Peer-to-peer, DHTs, gossip protocols, BitTorrent-style systems *(awareness)*; edge computing and CDNs as distributed systems *(awareness)*.

**Messaging and event streaming**

- Concepts: message vs event vs command, queue vs topic/log, point-to-point vs publish/subscribe, push vs pull consumers, competing consumers, fan-out, routing, message schema and versioning (JSON Schema, Avro, Protobuf, schema registry, compatibility modes), message size limits and the claim-check pattern, ordering keys, partitioning for parallelism, consumer groups and offsets, acknowledgment modes, redelivery, dead-letter queues, TTL, priority queues, delayed messages, idempotent consumers, deduplication windows, poison pill handling, backpressure, throughput vs latency, durability and persistence, broker vs brokerless (ZeroMQ *(awareness)*).
- **Apache Kafka**: brokers and clusters, topics, partitions, replication factor and in-sync replicas, leaders and followers, producers (keys, partitioners, acks, idempotent producer, batching and linger, compression, transactions), consumers (consumer groups, rebalancing, offsets and commit strategies, `auto.offset.reset`, lag), retention (time/size) and log compaction, exactly-once semantics, Kafka Connect (source/sink connectors, Debezium for CDC), Schema Registry, Kafka Streams and ksqlDB *(awareness)*, KRaft vs ZooKeeper, tooling (`kafka-topics`, `kafka-console-consumer`, Kafka UI/Redpanda Console, `kcat`), Python clients (`confluent-kafka`, `aiokafka`, `kafka-python`), capacity and partition count planning, monitoring (lag, under-replicated partitions), alternatives (Redpanda, Apache Pulsar, AWS Kinesis/MSK, Azure Event Hubs, Google Pub/Sub, NATS JetStream).
- **RabbitMQ** (AMQP): exchanges (direct, fanout, topic, headers), queues, bindings and routing keys, acknowledgments and prefetch, durability and persistence, dead-letter exchanges, TTL, priority queues, quorum queues vs classic, clustering and federation *(awareness)*, management UI, `pika`/`aio-pika`, when a broker beats a log.
- Cloud queues: AWS SQS/SNS/EventBridge, Google Pub/Sub, Azure Service Bus; Redis Streams and Redis pub/sub as lightweight options; Celery as a task-queue abstraction over brokers; NATS *(awareness)*; MQTT for IoT *(awareness)*.
- Event-driven patterns: event notification vs event-carried state transfer vs event sourcing, domain events vs integration events, the transactional outbox pattern (and inbox pattern), change data capture as outbox, publish-subscribe, event choreography vs orchestration, sagas (compensating transactions, saga log, orchestrator state machines — Temporal/Conductor *(awareness)*), process managers, eventual consistency in the UI (optimistic UI, pending states, reconciliation), event versioning and upcasting, replaying events, event schema governance, AsyncAPI for documentation.

**Microservices**

- Definition and characteristics: independently deployable, organized around business capabilities, owning their data, smart endpoints and dumb pipes, decentralized governance, designed for failure, automated infrastructure; what they cost (operational complexity, distributed debugging, data consistency, latency, testing, duplicated effort).
- Decomposition: by bounded context/business capability, by subdomain, by volatility, by scaling needs; service granularity (nano-services and distributed monolith anti-patterns); identifying seams in a monolith; data ownership and the database-per-service rule; shared libraries vs duplication; handling cross-cutting concerns.
- Communication: synchronous (REST/JSON, gRPC/Protobuf, GraphQL federation) vs asynchronous (events, commands over queues), request/response vs fire-and-forget vs publish/subscribe, API gateways (routing, auth, rate limiting, request aggregation, protocol translation — Kong, Traefik, Envoy, AWS API Gateway, NGINX), backend-for-frontend, service discovery (DNS-based, Consul, Kubernetes services, Eureka *(awareness)*), client-side vs server-side load balancing, service mesh (Istio, Linkerd — sidecars, mTLS, retries, traffic splitting, observability), internal API contracts and versioning, consumer-driven contract testing (Pact), schema evolution rules.
- Data management: database per service, polyglot persistence, data duplication and read models (CQRS across services), API composition vs materialized views for queries, distributed transactions vs sagas, eventual consistency, reporting across services (data lake, CDC into a warehouse), reference data distribution, handling deletes and GDPR across services.
- Resilience in microservices: all the reliability patterns applied per call (timeouts, retries, circuit breakers, bulkheads, fallbacks), health checks, failure isolation, chaos testing, graceful degradation when a dependency is down, dependency mapping and criticality tiers.
- Observability across services: correlation IDs and context propagation, distributed tracing end to end, centralized logging, per-service RED dashboards, service maps, log/trace/metric correlation, debugging a request that crosses six services.
- Security across services: service-to-service authentication (mTLS, JWTs between services, SPIFFE/SPIRE *(awareness)*), token propagation and exchange, API gateway as the auth boundary, zero trust networking, secrets per service, least-privilege service accounts.
- Deployment and operations: one pipeline per service, independent versioning, containers and Kubernetes per service, canary/blue-green per service, configuration management, feature flags, environment strategy, cost per service, ownership and on-call per service.
- Testing microservices: the test pyramid per service, component tests with mocked dependencies, contract tests, integration tests with Docker Compose/Testcontainers, end-to-end tests sparingly, consumer-driven contracts, testing in production (canaries, synthetic monitoring, shadow traffic *(awareness)*).
- Migration: strangler fig, branch by abstraction, parallel run, extracting a service from a monolith (identify seam → create module boundary → separate data → expose API → redirect traffic → remove), merging services back, when to stop splitting.
- Organization: Conway's law and the inverse Conway maneuver, team topologies (stream-aligned, platform, enabling, complicated-subsystem), ownership models, platform engineering and internal developer platforms, service catalogs (Backstage *(awareness)*), documentation per service.
- Serverless architectures: functions as services, event sources, cold starts, state management, step functions/workflows, costs at scale, when serverless beats containers.
- Service templates and chassis: shared observability, health checks, config loading, graceful shutdown, auth middleware baked into a starter.

**System design**

- Method: clarify functional requirements, non-functional requirements and constraints (scale, latency, consistency, availability, durability, cost), estimate (users, DAU, QPS and peak QPS, read/write ratio, storage per record and total, bandwidth, growth), define APIs, sketch high-level architecture, design the data model and choose stores, identify bottlenecks and single points of failure, deep-dive the hard parts, discuss trade-offs, failure modes, scaling path, monitoring and operations, cost; communicating the design.
- Numbers to know: latency numbers (L1 cache \~1 ns, RAM \~100 ns, SSD read \~100 µs, HDD seek \~10 ms, same-datacenter round trip \~0.5 ms, cross-continent \~150 ms), throughput of a single Postgres/Redis/Kafka node (orders of magnitude), storage sizes, availability nines and their downtime per year, powers of two and data unit conversions.
- Building blocks and when to use each: DNS and anycast, CDN, load balancers (L4/L7, algorithms — round robin, least connections, consistent hashing; health checks; sticky sessions), API gateway, reverse proxy, web/application servers (stateless), caches (client, CDN, application, database query cache; cache-aside/read-through/write-through/write-behind; eviction; hot keys; stampede), relational vs NoSQL stores (and multi-model), replication and sharding, search indexes, blob storage and presigned uploads, message queues and event logs, stream processors, batch jobs, rate limiters (token bucket, leaky bucket, fixed/sliding window, distributed with Redis), unique ID generators, distributed locks and coordination services, geospatial indexes (geohash, quadtree, H3, PostGIS), bloom filters and HyperLogLog, consistent hashing, service discovery, configuration services, feature flag services, notification/push services, real-time channels (WebSockets with pub/sub fan-out), long-running workflow engines, scheduler/cron services, data pipelines and warehouses, CDN edge compute *(awareness)*.
- Scaling techniques: vertical vs horizontal scaling, stateless services and externalized state, caching at every layer, read replicas, sharding, async processing and queues, CQRS, denormalization, precomputation, batching, connection pooling, compression, CDN offload, database indexing and query optimization, partitioning hot data, multi-region (active-passive, active-active, data residency, latency-based routing, replication conflicts), capacity planning and autoscaling, cost-aware design.
- Availability and reliability techniques: redundancy, failover, health checks, multi-AZ/region, graceful degradation, bulkheads, circuit breakers, retries and idempotency, backups and restore, disaster recovery (RPO/RTO), chaos testing, monitoring and alerting, SLOs.
- Security in design: auth at the gateway, encryption, rate limiting, input validation, secrets, audit, PII handling, DDoS mitigation.
- Classic systems to be able to design fully: URL shortener, pastebin, key-value store (Dynamo-style), rate limiter, unique ID generator, web crawler, notification system (push/SMS/email, fan-out, preferences), news feed/timeline (fan-out on write vs read), chat/messaging (WhatsApp/Slack: delivery, presence, group chat, ordering), search autocomplete/typeahead, video platform (YouTube/Netflix: upload, transcoding, CDN, adaptive streaming), file storage and sync (Dropbox/Google Drive: chunking, deduplication, sync, conflicts), proximity/location service (Uber/Yelp: geo-index, matching, ETA), ride-sharing dispatch, payment system (idempotency, ledger, reconciliation, double-entry), e-commerce (catalog, cart, checkout, inventory, orders, flash sales), ticket booking (seat locking, overselling), hotel/calendar reservation, distributed cache, distributed message queue, distributed job scheduler, metrics and logging system, ad click aggregation/real-time analytics, stock exchange/matching engine *(awareness)*, email service, collaborative editor (Google Docs: OT/CRDT *(awareness)*), social graph/friend recommendations, leaderboard, S3-like object store, Twitter/X search, code deployment system, digital wallet, Google Maps *(awareness)*, recommendation system *(awareness: candidate generation, ranking, feature stores)*, LLM/RAG application architecture (embeddings, vector store, retrieval, prompt pipeline, caching, evaluation, cost and latency control).
- Design documentation for real systems: full design doc structure (context, goals/non-goals, requirements, estimates, architecture diagram, data model, API, detailed design of hard parts, failure modes, security and privacy, observability, rollout plan, alternatives considered, open questions, cost), reviewing others' designs, design review culture.

**Go for infrastructure services**

- Syntax and types, packages and modules (`go mod`), slices and maps, structs and methods, interfaces (implicit satisfaction), error handling (`error` values, wrapping, `errors.Is/As`), pointers, goroutines, channels (buffered/unbuffered, `select`, closing), `sync` (WaitGroup, Mutex, Once), `context` for cancellation and deadlines, the standard library HTTP server and client, JSON encoding, testing with `go test`, `gofmt`/`go vet`/`golangci-lint`, building static binaries and tiny Docker images, generics basics, common libraries (chi/gin, gRPC-go, sqlx/pgx). Purpose: one service in Go, reading Kubernetes/Docker/Terraform-ecosystem code, understanding static typing and CSP-style concurrency.

## Stage 9 — Professional practice

- **Team Git workflow**: feature branches, pull requests, small PRs, meaningful commit history, interactive rebase, squash vs merge, `bisect`, `cherry-pick`, `reflog` recovery, conventional commits, monorepo vs polyrepo *(awareness)*, code owners files, branch protection.
- **Code review**: giving review (correctness, tests, readability, design, security, performance; blocking vs non-blocking comments; tone), receiving review, review turnaround, self-review before requesting, PR descriptions (what, why, how to test, screenshots), review checklists, pair and mob programming *(awareness)*.
- **Agile and delivery**: Scrum (roles, sprints, planning, daily standup, review, retrospective, backlog refinement), Kanban (WIP limits, flow, cycle time), user stories and acceptance criteria, definition of ready/done, estimation (story points, t-shirt sizes, why estimates fail, no-estimates), velocity, roadmaps vs backlogs, release planning, working with product managers and designers, shaping work (Shape Up *(awareness)*), DORA metrics (deployment frequency, lead time, change failure rate, time to restore).
- **Requirements and communication**: asking why, clarifying ambiguity, writing a short spec/PRD, non-functional requirements, scope negotiation, saying no with alternatives, status updates, escalating risks early, stakeholder management, meeting hygiene, async communication, writing clearly (design docs, RFCs, ADRs, READMEs, API docs, runbooks, postmortems, Slack/email), documentation-as-code, diagrams in docs, docs for different audiences, Google-style technical writing principles.
- **Debugging discipline**: reproduce → isolate → form hypotheses → test one at a time → fix → regression test → ask why it escaped; bisecting (code, time, data), reading logs and traces, differential debugging, rubber-duck debugging, debugging production safely, heisenbugs and concurrency bugs, memory leaks, performance regressions, post-incident learning.
- **Working with existing and legacy code**: characterization tests, seams, sprout method/class, wrap method, dependency-breaking techniques, strangler fig, incremental refactoring, reading code quickly, archaeology with `git log`/`blame`, dealing with no tests and no docs, upgrading dependencies and frameworks safely, deprecation handling, migrating Python versions.
- **Planning your own work**: breaking features into vertical slices, sequencing for early feedback, spikes and prototypes, estimating with uncertainty ranges, managing scope creep, keeping a worklog, time-boxing, knowing when to ask for help, deep work and context switching.
- **Engineering practices**: trunk-based development, continuous integration discipline, feature flags, small batches, test automation ownership, definition of done including observability and docs, blameless culture, on-call participation, operational ownership (you build it, you run it), keeping dependencies updated, security hygiene.
- **Open source**: reading issues, reproducing, bisecting, writing a good bug report, contributing guidelines, forking and PR etiquette, licenses, maintaining a small project, semantic versioning and changelogs, community norms.
- **AI-assisted engineering**: using assistants for explanation, boilerplate, tests, refactoring suggestions and code review; prompting with context; verifying every output; never pasting secrets or proprietary data without permission; agentic coding tools (Claude Code, Cursor, Copilot agent mode) once you can judge output; understanding where models fail (hallucinated APIs, subtle bugs, outdated patterns); maintaining your own understanding of every line you commit; evaluating AI features you build (evals, guardrails, cost, latency).
- **Keeping current**: engineering blogs, release notes of core tools, conference talks, Hacker News/newsletters, one new technology deep-dive per year, side projects, teaching and writing, mentoring.
- **Career skills**: portfolio (3 polished projects with READMEs, live demos, architecture docs), GitHub profile, résumé with outcomes and metrics, LinkedIn, technical interview types (coding/DSA, system design, behavioral — STAR stories, take-home, pair programming, debugging), negotiation basics, onboarding plan for a new job (first 30/60/90 days), levels and expectations (junior → mid → senior → staff), feedback and 1:1s, choosing between generalist and specialist paths.
- **Ethics and responsibility**: privacy, accessibility, bias in systems, security duty of care, honest estimates and status, sustainable pace, environmental cost of compute *(awareness)*.

## Python ecosystem: tools and libraries by category

Primary = learn well. Alternatives = recognize and know when they are chosen.

| Category | Primary | Alternatives / awareness |
| --- | --- | --- |
| Environments and packaging | `uv`, `venv`, `pip`, `pyproject.toml`, `pyenv` | Poetry, PDM, Hatch, conda, pipx, pip-tools |
| Formatting, linting, typing | `ruff`, `black`, `mypy`/`pyright`, `pre-commit` | flake8, pylint, isort, bandit |
| Testing | `pytest`, `pytest-cov`, `pytest-mock`, `unittest.mock`, Hypothesis, Playwright | unittest, tox/nox, pytest-xdist, syrupy, mutmut, schemathesis, Locust |
| Debugging and profiling | `pdb`/`breakpoint()`, VS Code debugger, `cProfile`, `py-spy` | ipdb, line\_profiler, memory\_profiler, scalene, Pyroscope |
| CLI | `argparse`, `typer`, `rich` | click, Textual |
| HTTP clients | `httpx`, `requests` | aiohttp, urllib3, `tenacity` for retries |
| Web frameworks | FastAPI, Django + DRF | Flask, Litestar, Starlette, Sanic, Tornado |
| Validation and settings | Pydantic v2, `pydantic-settings` | attrs, marshmallow, dataclasses, python-dotenv |
| Servers | Uvicorn, Gunicorn | Hypercorn, Granian, uWSGI |
| Templating and frontend glue | Jinja2, HTMX | Mako |
| Databases | `psycopg` 3, `asyncpg`, SQLAlchemy 2, Alembic | Django ORM, SQLModel, Peewee, Tortoise, Piccolo, `sqlite3` |
| Caches and KV | `redis-py` | Memcached clients, `cachetools`, `diskcache` |
| Other data stores | `pymongo`/`motor`, `neo4j` driver, `elasticsearch-py`, `boto3` (S3) | `cassandra-driver`, `pgvector`, `qdrant-client`, `networkx`, `duckdb` |
| Task queues and scheduling | Celery, APScheduler | RQ, Dramatiq, arq, Huey, Taskiq, Temporal SDK |
| Messaging | `confluent-kafka`, `aiokafka`, `pika`/`aio-pika` | kafka-python, `boto3` SQS/SNS, nats-py, paho-mqtt |
| Concurrency | `asyncio`, `concurrent.futures`, `threading`, `multiprocessing` | anyio, trio, uvloop, joblib |
| Auth and security | `passlib`/`argon2-cffi`, `PyJWT`/`python-jose`, `authlib`, `cryptography`, `secrets`, `pyotp` | itsdangerous, Casbin, bandit, pip-audit |
| Logging and observability | `logging`, `structlog`, `sentry-sdk`, `prometheus-client`, OpenTelemetry Python | loguru, `opentelemetry-instrumentation-*` |
| Serialization and formats | `json`, `orjson`, `csv`, `pyyaml`, `tomllib`, Protobuf, `msgpack` | `pickle` (unsafe), `avro`, `pyarrow` |
| Dates and times | `datetime`, `zoneinfo` | pendulum, arrow, python-dateutil |
| Files and media | `pathlib`, Pillow, `openpyxl`, `python-multipart` | WeasyPrint, ReportLab, ffmpeg bindings |
| Email and notifications | provider SDKs (SendGrid, SES via `boto3`), `smtplib`, `email` | Mailpit for local testing |
| gRPC and GraphQL | `grpcio` + `grpcio-tools`, Strawberry | Graphene, Ariadne, betterproto |
| Data and analytics | `pandas`, `polars`, `numpy`, `pyarrow` | `duckdb`, Airflow, Dagster, Prefect, dbt |
| Infrastructure from Python | `boto3`, Pulumi, Ansible, Fabric/Invoke | docker-py, kubernetes client |
| Documentation | MkDocs (Material), Sphinx, docstrings | pdoc, OpenAPI via FastAPI |
| Packaging and distribution | `build`, `twine`, `hatchling`, PyPI, Docker images | PyInstaller, Nuitka |
| Performance | `functools.cache`, `orjson`, `uvloop`, Cython/`numba` *(awareness)* | PyPy, Rust extensions with PyO3/maturin, mypyc |
| AI/LLM application building | Anthropic/OpenAI SDKs, LangChain/LlamaIndex *(awareness)*, pgvector/Qdrant, evals | Hugging Face `transformers`, `sentence-transformers`, vLLM |

## Order and project per stage

The stages are learned in order; the practical track runs through one application that grows with you. Durations assume 10–15 hours a week.

| Stage | Weeks | Core of the stage | Project that proves it |
| --- | --- | --- | --- |
| 0 | 1 | Shell, Git, editor, Python environments | Repo with branches, commits and a README |
| 1 | 6–8 | Full Python language, pytest, typing, tooling | CLI app with SQLite/JSON, 80% test coverage, published package |
| 2 | 8–10 | Data structures, algorithms, complexity | Own data-structures library + graph route finder; 150 problems |
| 3 | 6–8 | Hardware, memory, C, OS, concurrency, networking, HTTP | Async crawler + HTTP server from raw sockets |
| 4 | 4–6 | Postgres, SQL, indexes, transactions, Redis, Mongo, Neo4j, Elasticsearch, S3 | Stage 1 app on Postgres with Alembic, Redis cache, schema doc |
| 5 | 12–16 | FastAPI/Django, API design, auth, jobs, TypeScript/React, testing | Multi-user SaaS app, deployed, CI, OAuth, real-time feature |
| 6 | 8–10 | Clean code, patterns, SOLID, clean/hexagonal architecture, DDD, ADRs, C4 | Same app as a modular monolith; domain tests with no DB |
| 7 | 8–10 | Docker, CI/CD, AWS, Terraform, Kubernetes, observability, security | Same app in the cloud, everything as code, dashboards, runbook |
| 8 | 10–12 | Distributed systems, Kafka, sagas, microservices, system design, Go | Same app as 3–5 event-driven services; 20 system designs |
| 9 | ongoing | Team workflow, review, agile, writing, debugging, career | 5 merged open-source PRs, portfolio of 3 projects |

After Stage 8 you know every concept a mid-level backend or full-stack engineer is expected to know. What remains — judgment about when each applies — comes only from using them on real systems with real users.
