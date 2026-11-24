from linked_queue import LinkedQueue


class BrokenQueue(LinkedQueue):
    def dequeue(self) -> int:
        if self._head is None:
            raise IndexError("empty queue")
        value = self._head.value
        self._head = self._head.next
        self._size -= 1
        # BUG: the empty queue retains its old tail.
        return value


if __name__ == "__main__":
    broken = BrokenQueue()
    broken.enqueue(10)
    print("removed:", broken.dequeue())
    try:
        broken.check_invariants()
    except AssertionError as error:
        print("first broken invariant:", error)
    broken.enqueue(20)
    try:
        broken.dequeue()
    except IndexError:
        print("later symptom: empty removal after enqueue")

    fixed = LinkedQueue()
    fixed.enqueue(10)
    fixed.dequeue()
    fixed.check_invariants()
    fixed.enqueue(20)
    print("fixed:", fixed.dequeue(), len(fixed))
