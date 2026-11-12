from collections import deque
from unittest import TestCase

from hypothesis import example, given, settings, strategies as st

from linked_queue import LinkedQueue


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
@example([10, None, 20, None])
@example([None, None, 0, 0, None, None, None])
@given(st.lists(st.one_of(st.none(), st.integers()), max_size=60))
def test_history(operations: list[int | None]) -> None:
    queue = LinkedQueue()
    model: deque[int] = deque()
    assertions = TestCase()
    for operation in operations:
        if operation is not None:
            queue.enqueue(operation)
            model.append(operation)
        elif model:
            expected = model.popleft()
            assert queue.dequeue() == expected
        else:
            with assertions.assertRaises(IndexError):
                queue.dequeue()
        queue.check_invariants()
        assert len(queue) == len(model)
        assert queue.snapshot() == list(model)


if __name__ == "__main__":
    test_round_trip()
    test_history()
    print("2 property tests passed")
