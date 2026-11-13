from __future__ import annotations


class Node:
    def __init__(self, value: str) -> None:
        self.value = value
        self.prev: Node | None = None
        self.next: Node | None = None
        self._owner: object | None = None


class DoublyLinkedList:
    def __init__(self) -> None:
        self.head: Node | None = None
        self.tail: Node | None = None
        self.size = 0
        self._token = object()

    def _require_member(self, node: Node) -> None:
        if node._owner is not self._token:
            raise ValueError("node is not a live member of this list")

    def insert_after(self, left: Node | None, value: str) -> Node:
        # None means insert at the front, including into an empty list.
        if left is not None:
            self._require_member(left)
        right = self.head if left is None else left.next
        node = Node(value)
        node.prev = left
        node.next = right
        if left is None:
            self.head = node
        else:
            left.next = node
        if right is None:
            self.tail = node
        else:
            right.prev = node
        node._owner = self._token
        self.size += 1
        return node

    def append(self, value: str) -> Node:
        return self.insert_after(self.tail, value)

    def remove(self, node: Node) -> str:
        self._require_member(node)
        left, right = node.prev, node.next
        if left is None:
            self.head = right
        else:
            left.next = right
        if right is None:
            self.tail = left
        else:
            right.prev = left
        node.prev = None
        node.next = None
        node._owner = None
        self.size -= 1
        return node.value

    def values(self, reverse: bool = False) -> list[str]:
        result: list[str] = []
        node = self.tail if reverse else self.head
        while node is not None:
            result.append(node.value)
            node = node.prev if reverse else node.next
        return result

    def check(self) -> None:
        # Diagnostic O(n) walk; keep it outside constant-time mutations.
        assert self.size >= 0
        if self.size == 0:
            assert self.head is None and self.tail is None
            return
        assert self.head is not None and self.tail is not None
        assert self.head.prev is None and self.tail.next is None
        previous: Node | None = None
        node: Node | None = self.head
        count = 0
        while node is not None:
            assert count < self.size, "cycle or incorrect size"
            assert node.prev is previous, "broken backward link"
            assert node._owner is self._token
            previous = node
            node = node.next
            count += 1
        assert previous is self.tail
        assert count == self.size


def demo() -> None:
    # Intermediate: insert into a gap, then unlink the same node.
    chain = DoublyLinkedList()
    a = chain.append("A")
    c = chain.append("C")
    b = chain.insert_after(a, "B")
    print(chain.values(), chain.values(reverse=True))
    print("removed:", chain.remove(b))
    chain.check()
    print(chain.values(), chain.size)

    # Advanced: exercise both endpoints and a stale handle.
    chain.remove(a)
    chain.check()
    chain.remove(c)
    chain.check()
    print("empty:", chain.head is None, chain.tail is None, chain.size)
    try:
        chain.remove(b)
    except ValueError as error:
        print(error)
    chain.insert_after(None, "restart")
    chain.check()
    print(chain.values())

    # Real world: cancellation uses the handle returned at registration.
    waiting = DoublyLinkedList()
    waiting.append("ticket-101")
    cancel_handle = waiting.append("ticket-102")
    waiting.append("ticket-103")
    waiting.remove(cancel_handle)
    waiting.check()
    print("waiting:", waiting.values())


if __name__ == "__main__":
    demo()
