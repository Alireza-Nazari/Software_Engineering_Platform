from __future__ import annotations

class Node:
    def __init__(self, value: int, next: Node | None = None) -> None:
        self.value = value
        self.next = next

class SinglyLinkedList:
    def __init__(self) -> None:
        self.head: Node | None = None
        self.tail: Node | None = None
        self.size = 0

    def appendleft(self, value: int) -> None:
        new = Node(value, self.head)
        self.head = new
        if self.tail is None:
            self.tail = new
        self.size += 1

    def append(self, value: int) -> None:
        new = Node(value)
        if self.tail is None:
            self.head = new
        else:
            self.tail.next = new
        self.tail = new
        self.size += 1

    def popleft(self) -> int:
        victim = self.head
        if victim is None:
            raise IndexError("empty linked list")
        self.head = victim.next
        if self.head is None:
            self.tail = None
        self.size -= 1
        victim.next = None
        return victim.value

    def remove_first(self, value: int) -> bool:
        previous: Node | None = None
        current = self.head
        while current is not None:
            if current.value == value:
                if previous is None:
                    self.popleft()
                else:
                    previous.next = current.next
                    if current is self.tail:
                        self.tail = previous
                    self.size -= 1
                    current.next = None
                return True
            previous = current
            current = current.next
        return False

    def to_list(self) -> list[int]:
        result: list[int] = []
        current = self.head
        while current is not None:
            result.append(current.value)
            current = current.next
        return result

items = SinglyLinkedList()
items.append(20)
items.appendleft(10)
items.append(30)
print(items.to_list(), items.size)
print(items.remove_first(30))
items.append(40)
print(items.to_list(), items.size)
print(items.remove_first(99))
print(items.popleft(), items.popleft(), items.popleft())
print(items.head is None, items.tail is None, items.size)
items.append(50)
print(items.to_list(), items.size)
