from collections import deque
from collections.abc import Callable
from typing import Protocol

from hypothesis import example, given, settings, strategies as st

from linked_queue import LinkedQueue


class QueueLike(Protocol):
    """The public contract: any class with these methods can be checked."""

    def enqueue(self, value: int) -> None:
        """Add a value at the back."""

    def dequeue(self) -> int:
        """Remove and return the oldest value."""

    def snapshot(self) -> list[int]:
        """Return the values in FIFO order."""

    def check_invariants(self) -> None:
        """Raise AssertionError if the internal storage is invalid."""

    def __len__(self) -> int:
        """Return the number of waiting values."""


def check_history(
    make_queue: Callable[[], QueueLike], operations: list[int | None]
) -> None:
    """Apply each command to a queue and a deque model; compare after every one."""
    queue = make_queue()
    model: deque[int] = deque()
    for operation in operations:
        if operation is not None:
            queue.enqueue(operation)
            model.append(operation)
        elif model:
            expected = model.popleft()
            assert queue.dequeue() == expected
        else:
            try:
                queue.dequeue()
            except IndexError:
                pass
            else:
                raise AssertionError("empty dequeue must raise IndexError")
        queue.check_invariants()
        assert len(queue) == len(model)
        assert queue.snapshot() == list(model)


@settings(max_examples=200, derandomize=True, database=None, deadline=None)
@given(st.lists(st.integers(), max_size=60))
def test_round_trip(values: list[int]) -> None:
    queue = LinkedQueue()
    for value in values:
        queue.enqueue(value)
        queue.check_invariants()
    observed = []
    for _ in values:
        observed.append(queue.dequeue())
        queue.check_invariants()
    assert observed == values
    assert len(queue) == 0


@settings(max_examples=200, derandomize=True, database=None, deadline=None)
@example([0, None])
@example([10, None, 20, None])
@example([None, None, 0, 0, None, None, None])
@given(st.lists(st.one_of(st.none(), st.integers()), max_size=60))
def test_history(operations: list[int | None]) -> None:
    check_history(LinkedQueue, operations)


if __name__ == "__main__":
    test_round_trip()
    test_history()
    print("2 property tests passed")
