from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier, Lock
from time import monotonic


class CatalogCache:
    def __init__(self, loader: Callable[[str], str]) -> None:
        self.loader = loader
        self.locks = {key: Lock() for key in ("catalog", "offers")}
        self.entries: dict[str, tuple[str, float]] = {}

    def get(self, key: str) -> str:
        lock = self.locks[key]
        if not lock.acquire(timeout=1.0):
            raise TimeoutError("refresh wait budget exhausted")
        try:
            entry = self.entries.get(key)
            if entry is not None and monotonic() < entry[1]:
                return entry[0]
            value = self.loader(key)
            self.entries[key] = (value, monotonic() + 60.0)
            return value
        finally:
            lock.release()


def demo() -> None:
    calls: list[str] = []

    def load(key: str) -> str:
        calls.append(key)
        return "menu-v2"

    cache = CatalogCache(load)
    ready = Barrier(4)

    def request(number: int) -> str:
        ready.wait(timeout=5.0)
        return cache.get("catalog")

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(request, range(4)))
    print("results:", results)
    print("origin calls:", len(calls))


if __name__ == "__main__":
    demo()
