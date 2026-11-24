from __future__ import annotations

from dataclasses import dataclass


@dataclass(eq=False)
class Node:
    value: int
    next: Node | None = None


class LinkedQueue:
    def __init__(self) -> None:
        self._head: Node | None = None
        self._tail: Node | None = None
        self._size = 0

    def __len__(self) -> int:
        return self._size

    def enqueue(self, value: int) -> None:
        node = Node(value)
        if self._tail is None:
            self._head = node
        else:
            self._tail.next = node
        self._tail = node
        self._size += 1

    def dequeue(self) -> int:
        if self._head is None:
            raise IndexError("empty queue")
        value = self._head.value
        self._head = self._head.next
        self._size -= 1
        if self._head is None:
            self._tail = None
        return value

    def check_invariants(self) -> None:
        assert self._size >= 0, "negative size"
        if self._size == 0:
            assert self._head is None, "empty queue keeps head"
            assert self._tail is None, "empty queue keeps tail"
            return
        assert self._head is not None, "nonempty queue lacks head"
        assert self._tail is not None, "nonempty queue lacks tail"
        seen: set[Node] = set()
        node: Node | None = self._head
        last = None
        while node is not None:
            assert node not in seen, "cycle in queue"
            seen.add(node)
            last = node
            node = node.next
        assert len(seen) == self._size, "size disagrees with links"
        assert last is self._tail, "tail is not final reachable node"
        assert self._tail.next is None, "tail has a successor"

    def snapshot(self) -> list[int]:
        self.check_invariants()
        values: list[int] = []
        node = self._head
        while node is not None:
            values.append(node.value)
            node = node.next
        return values


if __name__ == "__main__":
    queue = LinkedQueue()
    queue.enqueue(10)
    queue.enqueue(20)
    print(queue.dequeue(), queue.snapshot())
    print(queue.dequeue(), queue.snapshot())
    queue.enqueue(30)
    print(queue.snapshot(), len(queue))
