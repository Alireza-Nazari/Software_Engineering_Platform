"""A teaching LRU cache for string keys and integer values (Python 3.13)."""

from __future__ import annotations


class Node:
    def __init__(self, key: str, value: int) -> None:
        self.key = key
        self.value = value
        self.prev: Node = self
        self.next: Node = self


class LRUCache:
    def __init__(self, capacity: int) -> None:
        if capacity < 0:
            raise ValueError("capacity must be nonnegative")
        self.capacity = capacity
        self.nodes: dict[str, Node] = {}
        self.root = Node("", 0)  # Boundary marker, never a cached entry.

    def _unlink(self, node: Node) -> None:
        node.prev.next = node.next
        node.next.prev = node.prev
        node.prev = node.next = node

    def _append_mru(self, node: Node) -> None:
        last = self.root.prev
        node.prev = last
        node.next = self.root
        last.next = node
        self.root.prev = node

    def get(self, key: str) -> int | None:
        node = self.nodes.get(key)
        if node is None:
            return None
        self._unlink(node)
        self._append_mru(node)
        return node.value

    def put(self, key: str, value: int) -> None:
        if self.capacity == 0:
            return
        node = self.nodes.get(key)
        if node is not None:
            node.value = value
            self._unlink(node)
            self._append_mru(node)
            return
        if len(self.nodes) == self.capacity:
            victim = self.root.next
            self._unlink(victim)
            del self.nodes[victim.key]
        node = Node(key, value)
        self.nodes[key] = node
        self._append_mru(node)

    def snapshot(self) -> list[tuple[str, int]]:
        result: list[tuple[str, int]] = []
        node = self.root.next
        while node is not self.root:
            result.append((node.key, node.value))
            node = node.next
        return result


if __name__ == "__main__":
    cache = LRUCache(2)
    cache.put("A", 10)
    cache.put("B", 20)
    print(cache.snapshot())
    print("get A:", cache.get("A"))
    print(cache.snapshot())
    cache.put("C", 30)
    print(cache.snapshot())
    cache.put("A", 11)
    print(cache.snapshot())
    print("get B:", cache.get("B"))
