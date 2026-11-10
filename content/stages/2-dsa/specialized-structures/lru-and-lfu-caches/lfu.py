"""Exact resident LFU with LRU ties and OrderedDict buckets (Python 3.13)."""

from collections import OrderedDict


class LFUCache:
    def __init__(self, capacity: int) -> None:
        if capacity < 0:
            raise ValueError("capacity must be nonnegative")
        self.capacity = capacity
        self.entries: dict[str, tuple[int, int]] = {}  # key -> (value, count)
        self.buckets: dict[int, OrderedDict[str, None]] = {}
        self.min_freq = 0

    def _touch(self, key: str) -> None:
        value, freq = self.entries[key]
        bucket = self.buckets[freq]
        del bucket[key]
        if not bucket:
            del self.buckets[freq]
            if self.min_freq == freq:
                self.min_freq = freq + 1
        new_freq = freq + 1
        self.entries[key] = (value, new_freq)
        if new_freq not in self.buckets:
            self.buckets[new_freq] = OrderedDict()
        self.buckets[new_freq][key] = None  # Append at this bucket's MRU end.

    def get(self, key: str) -> int | None:
        if key not in self.entries:
            return None
        value, _ = self.entries[key]
        self._touch(key)
        return value

    def put(self, key: str, value: int) -> None:
        if self.capacity == 0:
            return
        if key in self.entries:
            _, freq = self.entries[key]
            self.entries[key] = (value, freq)
            self._touch(key)
            return
        if len(self.entries) == self.capacity:
            bucket = self.buckets[self.min_freq]
            victim, _ = bucket.popitem(last=False)
            del self.entries[victim]
            if not bucket:
                del self.buckets[self.min_freq]
        self.entries[key] = (value, 1)
        if 1 not in self.buckets:
            self.buckets[1] = OrderedDict()
        self.buckets[1][key] = None
        self.min_freq = 1

    def snapshot(self) -> list[tuple[int, list[str]]]:
        return [(f, list(self.buckets[f])) for f in sorted(self.buckets)]


if __name__ == "__main__":
    cache = LFUCache(2)
    cache.put("A", 10)
    cache.put("B", 20)
    print(cache.snapshot())
    print("get A:", cache.get("A"))
    print(cache.snapshot())
    print("get B:", cache.get("B"))
    print(cache.snapshot())
    cache.put("C", 30)
    print(cache.snapshot())
    cache.put("B", 21)
    print(cache.snapshot())
    print("get A:", cache.get("A"))
