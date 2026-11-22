"""An integer skip set for studying forward links; single-threaded only."""

from __future__ import annotations

from random import Random


class Node:
    def __init__(self, key: int, height: int) -> None:
        self.key = key
        self.forward: list[Node | None] = [None] * height


class SkipSet:
    def __init__(self, max_height: int = 8, seed: int = 7) -> None:
        if max_height < 1:
            raise ValueError("max_height must be positive")
        self.head = Node(0, max_height)  # Its key is never compared.
        self.rng = Random(seed)

    def _predecessors(self, key: int) -> list[Node]:
        before = [self.head] * len(self.head.forward)
        current = self.head
        for level in reversed(range(len(before))):
            candidate = current.forward[level]
            while candidate is not None and candidate.key < key:
                current = candidate
                candidate = current.forward[level]
            before[level] = current
        return before

    def contains(self, key: int) -> bool:
        candidate = self._predecessors(key)[0].forward[0]
        return candidate is not None and candidate.key == key

    def add(self, key: int) -> bool:
        before = self._predecessors(key)
        candidate = before[0].forward[0]
        if candidate is not None and candidate.key == key:
            return False
        height = 1
        while height < len(before) and self.rng.random() < 0.5:
            height += 1
        node = Node(key, height)
        for level in range(height):
            node.forward[level] = before[level].forward[level]
            before[level].forward[level] = node
        return True

    def discard(self, key: int) -> bool:
        before = self._predecessors(key)
        node = before[0].forward[0]
        if node is None or node.key != key:
            return False
        for level in reversed(range(len(node.forward))):
            before[level].forward[level] = node.forward[level]
        return True

    def between(self, low: int, high: int) -> list[int]:
        result: list[int] = []
        node = self._predecessors(low)[0].forward[0]
        while node is not None and node.key < high:
            result.append(node.key)
            node = node.forward[0]
        return result


def demo() -> None:
    scores = SkipSet()
    for key in (30, 10, 50, 40):
        scores.add(key)
    print("membership:", scores.contains(40), scores.contains(35))
    print("duplicate added:", scores.add(30))
    print("removed:", scores.discard(30), scores.discard(30))
    print("scores [20, 51):", scores.between(20, 51))
    print("negative key added:", scores.add(-5))
    print("scores [-10, 20):", scores.between(-10, 20))


if __name__ == "__main__":
    demo()
