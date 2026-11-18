"""Reproduce the lesson's boundary and random-successor checks with pytest."""

import pytest
from hypothesis import given, settings, strategies as st

from floyd import Node, cycle_entry, cycle_length, entry_index, has_cycle


@pytest.mark.parametrize(
    ("size", "entry"),
    [(0, None), (1, None), (2, None), (5, None), (6, None),
     (1, 0), (2, 0), (5, 0), (5, 2), (2003, 2000)],
    ids=["empty", "one-ending", "two-ending", "odd-ending", "even-ending",
         "self-loop", "two-cycle", "head-cycle", "tail-cycle", "long-tail"],
)
def test_boundary(size: int, entry: int | None) -> None:
    # Equal payloads must not make separate nodes appear identical.
    nodes = [Node(7) for _ in range(size)]
    for left, right in zip(nodes, nodes[1:]):
        left.next = right
    if entry is not None:
        nodes[-1].next = nodes[entry]
    head = nodes[0] if nodes else None
    before = [node.next for node in nodes]
    expected = nodes[entry] if entry is not None else None

    assert has_cycle(head) is (entry is not None)
    assert cycle_entry(head) is expected
    assert cycle_length(expected) == (size - entry if entry is not None else 0)
    assert all(node.next is old for node, old in zip(nodes, before))


@pytest.mark.parametrize(
    ("successor", "start"),
    [([], 0), ([0], -1), ([0], 1), ([1, -1], 0), ([1, 2], 0)],
)
def test_invalid_array(successor: list[int], start: int) -> None:
    with pytest.raises(ValueError):
        entry_index(successor, start)


def visited_entry(successor: list[int], start: int) -> int:
    seen: set[int] = set()
    cursor = start
    while cursor not in seen:
        seen.add(cursor)
        cursor = successor[cursor]
    return cursor


@st.composite
def successor_tables(draw: st.DrawFn) -> tuple[list[int], int]:
    size = draw(st.integers(min_value=1, max_value=60))
    successor = draw(st.lists(st.integers(min_value=0, max_value=size - 1),
                              min_size=size, max_size=size))
    start = draw(st.integers(min_value=0, max_value=size - 1))
    return successor, start


@settings(max_examples=300, derandomize=True, database=None)
@given(successor_tables())
def test_random_successors(case: tuple[list[int], int]) -> None:
    successor, start = case
    before = successor.copy()
    expected = visited_entry(successor, start)
    assert entry_index(successor, start) == expected
    assert successor == before

    # The same table represented by actual node references must give the same entry.
    nodes = [Node(7) for _ in successor]
    for node, target in zip(nodes, successor):
        node.next = nodes[target]
    links_before = [node.next for node in nodes]
    assert has_cycle(nodes[start])
    assert cycle_entry(nodes[start]) is nodes[expected]
    assert all(node.next is old for node, old in zip(nodes, links_before))
