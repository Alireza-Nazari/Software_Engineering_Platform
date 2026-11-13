"""Run with python3 -B path/to/check_bst.py; it imports bst.py from its own folder."""

from itertools import permutations

from bst import Node, contains, delete, inorder, insert, next_at_or_after


def check(root: Node | None, expected: set[int]) -> None:
    def bounds(node: Node | None, low: int | None, high: int | None) -> None:
        if node is None:
            return
        assert low is None or low < node.key
        assert high is None or node.key < high
        bounds(node.left, low, node.key)
        bounds(node.right, node.key, high)

    bounds(root, None, None)
    assert inorder(root) == sorted(expected)
    for key in range(-1, 6):
        assert contains(root, key) == (key in expected)
        assert next_at_or_after(root, key) == min(
            (value for value in expected if value >= key), default=None
        )


def check_all_small_orders() -> int:
    scenarios = 0
    for insertion_order in permutations(range(4)):
        for deletion_order in permutations(range(4)):
            root: Node | None = None
            expected: set[int] = set()
            check(root, expected)
            for key in insertion_order:
                root = insert(root, key)
                expected.add(key)
                check(root, expected)
                root = insert(root, key)
                check(root, expected)
            root = delete(root, 99)
            check(root, expected)
            for key in deletion_order:
                root = delete(root, key)
                expected.remove(key)
                check(root, expected)
                root = delete(root, key)
                check(root, expected)
            assert root is None
            scenarios += 1
    return scenarios


def check_successor_with_child() -> None:
    root: Node | None = None
    for key in [40, 20, 60, 50, 55, 70]:
        root = insert(root, key)
    root = delete(root, 40)
    check(root, {20, 50, 55, 60, 70})
    assert contains(root, 55)


def check_lower_bounds() -> None:
    root: Node | None = None
    for key in [40, 20, 60, 50, 55, 70]:
        root = insert(root, key)
    before = inorder(root)
    for query in range(10, 81):
        expected = next((value for value in before if value >= query), None)
        assert next_at_or_after(root, query) == expected
    assert [next_at_or_after(root, key) for key in [45, 56, 71]] == [50, 60, None]
    assert next_at_or_after(None, 45) is None
    assert inorder(root) == before


if __name__ == "__main__":
    total = check_all_small_orders()
    check_successor_with_child()
    check_lower_bounds()
    print(f"Passed {total} insertion/deletion order pairs, the successor-child case, and lower-bound queries.")
