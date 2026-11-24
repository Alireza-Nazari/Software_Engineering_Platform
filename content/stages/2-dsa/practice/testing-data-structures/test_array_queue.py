from hypothesis import example, given, settings, strategies as st

from array_queue import ArrayQueue
from test_queue_properties import check_history


@settings(max_examples=200, derandomize=True, database=None, deadline=None)
@example([0, None])
@example([10, None, 20, None])
@example([1, 2, 3, 4, None, None, 5, 6, 7, 8, 9, None, None, None])
@given(st.lists(st.one_of(st.none(), st.integers()), max_size=60))
def test_array_history(operations: list[int | None]) -> None:
    check_history(ArrayQueue, operations)


if __name__ == "__main__":
    test_array_history()
    print("array queue passed the same history check")
