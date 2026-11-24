class ArrayQueue:
    """FIFO queue stored in a growable circular array."""

    def __init__(self) -> None:
        self._slots: list[int | None] = [None] * 4
        self._start = 0
        self._size = 0

    def __len__(self) -> int:
        return self._size

    def _value_at(self, offset: int) -> int:
        value = self._slots[(self._start + offset) % len(self._slots)]
        if value is None:
            raise RuntimeError("live slot is empty")
        return value

    def enqueue(self, value: int) -> None:
        if self._size == len(self._slots):
            self._grow()
        self._slots[(self._start + self._size) % len(self._slots)] = value
        self._size += 1

    def dequeue(self) -> int:
        if self._size == 0:
            raise IndexError("empty queue")
        value = self._value_at(0)
        self._slots[self._start] = None
        self._start = (self._start + 1) % len(self._slots)
        self._size -= 1
        return value

    def _grow(self) -> None:
        live = [self._value_at(offset) for offset in range(self._size)]
        self._slots = [*live, *([None] * len(self._slots))]
        self._start = 0

    def check_invariants(self) -> None:
        capacity = len(self._slots)
        assert capacity >= 1, "no slots"
        assert 0 <= self._start < capacity, "start outside the array"
        assert 0 <= self._size <= capacity, "size does not fit the array"
        live_slots = {(self._start + i) % capacity for i in range(self._size)}
        for index, slot in enumerate(self._slots):
            if index in live_slots:
                assert slot is not None, "live slot is empty"
            else:
                assert slot is None, "stale value outside the live window"

    def snapshot(self) -> list[int]:
        self.check_invariants()
        return [self._value_at(offset) for offset in range(self._size)]
