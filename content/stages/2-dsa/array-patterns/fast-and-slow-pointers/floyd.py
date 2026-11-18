"""Guarded Floyd implementations used by the lesson and its checks."""


from __future__ import annotations


class Node:
    def __init__(self, value: int) -> None:
        self.value = value
        self.next: Node | None = None


def has_cycle(head: Node | None) -> bool:
    slow = fast = head
    while fast is not None and fast.next is not None:
        assert slow is not None
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False


def cycle_entry(head: Node | None) -> Node | None:
    slow = fast = head
    while fast is not None and fast.next is not None:
        assert slow is not None
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            seeker = head
            while seeker is not slow:
                assert seeker is not None and slow is not None
                seeker = seeker.next
                slow = slow.next
            return seeker
    return None


def cycle_length(entry: Node | None) -> int:
    if entry is None:
        return 0
    length = 1
    cursor = entry.next
    while cursor is not entry:
        assert cursor is not None
        cursor = cursor.next
        length += 1
    return length


def entry_index(successor: list[int], start: int) -> int:
    size = len(successor)
    if not 0 <= start < size:
        raise ValueError("invalid start")
    if any(not 0 <= target < size for target in successor):
        raise ValueError("invalid successor")
    slow = fast = start
    while True:
        slow = successor[slow]
        fast = successor[successor[fast]]
        if slow == fast:
            break
    seeker = start
    while seeker != slow:
        seeker = successor[seeker]
        slow = successor[slow]
    return seeker
