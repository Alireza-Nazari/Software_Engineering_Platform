import time
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from threading import Barrier, Lock
from typing import Protocol
from time import monotonic

KEYS = ("catalog", "offers")


class Cache(Protocol):
    """Anything with a `get(key)` method: all three caches below."""

    def get(self, key: str) -> str: ...


class NoCoordinationCache:
    """Cache-aside with no coordination: check, load, store."""

    def __init__(self, loader: Callable[[str], str]) -> None:
        self.loader = loader
        self.entries: dict[str, tuple[str, float]] = {}

    def get(self, key: str) -> str:
        entry = self.entries.get(key)
        if entry is not None and monotonic() < entry[1]:
            return entry[0]
        value = self.loader(key)
        self.entries[key] = (value, monotonic() + 60.0)
        return value


class LockedCache:
    """Double-checked per-key lock: fast read, lock, recheck, load, publish."""

    def __init__(self, loader: Callable[[str], str]) -> None:
        self.loader = loader
        self.locks = {key: Lock() for key in KEYS}
        self.entries: dict[str, tuple[str, float]] = {}

    def _fresh(self, key: str) -> str | None:
        entry = self.entries.get(key)
        if entry is not None and monotonic() < entry[1]:
            return entry[0]
        return None

    def get(self, key: str) -> str:
        value = self._fresh(key)              # 1. fast path: no lock for hits
        if value is not None:
            return value
        lock = self.locks[key]
        if not lock.acquire(timeout=1.0):     # 2. wait, but only so long
            raise TimeoutError("refresh wait budget exhausted")
        try:
            value = self._fresh(key)          # 3. recheck: someone may have filled it
            if value is not None:
                return value
            value = self.loader(key)          # 4. load and publish before release
            self.entries[key] = (value, monotonic() + 60.0)
            return value
        finally:
            lock.release()                    # 5. release on every exit path


class SingleflightCache:
    """Future-based singleflight: followers share the leader's result or error."""

    def __init__(self, loader: Callable[[str], str]) -> None:
        self.loader = loader
        self.guard = Lock()                   # protects only the dict below
        self.inflight: dict[str, Future[str]] = {}
        self.entries: dict[str, tuple[str, float]] = {}

    def get(self, key: str) -> str:
        entry = self.entries.get(key)
        if entry is not None and monotonic() < entry[1]:
            return entry[0]
        with self.guard:                      # elect: first caller creates the Future
            # recheck: a leader may have published while we waited for the guard
            entry = self.entries.get(key)
            if entry is not None and monotonic() < entry[1]:
                return entry[0]
            future = self.inflight.get(key)
            leader = future is None
            if future is None:
                future = self.inflight[key] = Future()
        if leader:
            try:
                value = self.loader(key)
                self.entries[key] = (value, monotonic() + 60.0)
                future.set_result(value)
            except BaseException as error:
                future.set_exception(error)   # followers see the same failure
            finally:
                with self.guard:
                    del self.inflight[key]    # a later call may retry
        return future.result(timeout=1.0)     # raises the leader's exception, if any


def run_four(cache: Cache, key: str = "catalog") -> list[str]:
    """Release four threads at once and collect each outcome."""
    ready = Barrier(4)

    def request(number: int) -> str:
        ready.wait(timeout=5.0)
        try:
            return cache.get(key)
        except Exception as error:
            return f"{type(error).__name__}: {error}"

    with ThreadPoolExecutor(max_workers=4) as pool:
        return list(pool.map(request, range(4)))


def demo() -> None:
    calls: list[str] = []

    def slow_load(key: str) -> str:
        calls.append(key)
        time.sleep(0.2)                       # the origin takes 200 ms
        return "menu-v2"

    variants: list[tuple[str, Callable[[Callable[[str], str]], Cache]]] = [
        ("without coordination", NoCoordinationCache),
        ("with per-key lock", LockedCache),
        ("with singleflight", SingleflightCache),
    ]
    for label, make in variants:
        calls.clear()
        results = run_four(make(slow_load))
        print(f"{label}: origin calls: {len(calls)}, results: {set(results)}")

    # Failure: the first load raises. Followers share that one failure.
    attempts: list[str] = []

    def failing_load(key: str) -> str:
        attempts.append(key)
        time.sleep(0.2)
        raise RuntimeError("origin down")

    results = run_four(SingleflightCache(failing_load))
    print(f"singleflight, origin down: origin calls: {len(attempts)}")
    print("every caller saw:", set(results))


if __name__ == "__main__":
    demo()
