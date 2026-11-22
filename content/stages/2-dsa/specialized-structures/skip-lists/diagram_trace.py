"""Real search, insert and delete on a 10/30/50 skip set with fixed heights."""

from __future__ import annotations


class Node:
    def __init__(self, key: int, height: int) -> None:
        self.key = key
        self.forward: list[Node | None] = [None] * height


head = Node(0, 2)
a, b, c = Node(10, 1), Node(30, 2), Node(50, 1)
head.forward = [a, b]
a.forward[0] = b
b.forward[0] = c


def predecessors(key: int) -> list[Node]:
    before = [head, head]
    current = head
    for level in (1, 0):
        candidate = current.forward[level]
        while candidate is not None and candidate.key < key:
            current = candidate
            candidate = current.forward[level]
        before[level] = current
    return before


before = predecessors(40)
candidate = before[0].forward[0]
assert candidate is not None
print("candidate for 40:", candidate.key)

node = Node(40, 2)  # A fixed height stands in for the coin flips.
for level in range(2):
    node.forward[level] = before[level].forward[level]
    before[level].forward[level] = node

before = predecessors(30)
for level in (1, 0):
    before[level].forward[level] = b.forward[level]

for level in (1, 0):
    keys: list[int] = []
    cursor = head.forward[level]
    while cursor is not None:
        keys.append(cursor.key)
        cursor = cursor.forward[level]
    print("L" + str(level) + ":", keys)
