from hypothesis import given, settings, strategies as st

from debug_queue import BrokenQueue
from test_queue_properties import check_history


@settings(max_examples=200, derandomize=True, database=None, deadline=None)
@given(st.lists(st.one_of(st.none(), st.integers()), max_size=60))
def test_broken_history(operations: list[int | None]) -> None:
    check_history(BrokenQueue, operations)


if __name__ == "__main__":
    test_broken_history()
