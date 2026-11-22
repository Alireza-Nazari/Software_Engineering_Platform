"""Regression checks for the lesson's Python 3.13 union-find example."""

import unittest
from itertools import product
from typing import cast

from union_find import UnionFind


class UnionFindTests(unittest.TestCase):
    def test_empty_and_singleton(self) -> None:
        for value in (1.0, "1", True, None):
            with self.assertRaises(TypeError):
                UnionFind(cast(int, value))  # cast leaves the runtime value unchanged.
        with self.assertRaises(ValueError):
            UnionFind(-1)
        empty = UnionFind(0)
        self.assertEqual(empty.components, 0)
        with self.assertRaises(IndexError):
            empty.find(0)
        single = UnionFind(1)
        self.assertEqual(single.find(0), 0)
        self.assertTrue(single.connected(0, 0))
        self.assertFalse(single.union(0, 0))
        self.assertEqual((single.components, single.rank), (1, [0]))

    def test_compression_preserves_groups_and_rank(self) -> None:
        uf = UnionFind(9)
        for a, b in [(0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (4, 6), (0, 4)]:
            uf.union(a, b)
        self.assertEqual(uf.parent, [0, 0, 0, 2, 0, 4, 4, 6, 8])
        before = uf.parent.copy()
        ranks = uf.rank.copy()
        count = uf.components

        def root_without_writes(parent: list[int], x: int) -> int:
            while parent[x] != x:
                x = parent[x]
            return x

        self.assertEqual(uf.find(7), 0)
        self.assertEqual(uf.parent, [0, 0, 0, 2, 0, 4, 0, 0, 8])
        self.assertEqual(uf.rank, ranks)
        self.assertEqual(uf.components, count)
        for a, b in product(range(9), repeat=2):
            was_connected = root_without_writes(before, a) == root_without_writes(before, b)
            is_connected = root_without_writes(uf.parent, a) == root_without_writes(uf.parent, b)
            self.assertEqual(is_connected, was_connected)

    def test_rank_wins_over_argument_order(self) -> None:
        uf = UnionFind(5)
        uf.union(2, 3)
        self.assertTrue(uf.union(0, 3))
        self.assertEqual(uf.find(0), 2)
        self.assertEqual(uf.rank, [0, 0, 1, 0, 0])
        uf.union(4, 1)
        self.assertTrue(uf.union(3, 1))
        self.assertEqual(uf.rank[2], 2)
        self.assertEqual(uf.components, 1)

    def test_duplicate_merge_can_compress_without_merging(self) -> None:
        uf = UnionFind(4)
        for a, b in [(0, 1), (2, 3), (0, 2)]:
            uf.union(a, b)
        self.assertEqual(uf.parent, [0, 0, 0, 2])
        self.assertFalse(uf.union(3, 1))
        self.assertEqual(uf.parent, [0, 0, 0, 0])
        self.assertEqual(uf.rank, [2, 0, 1, 0])
        self.assertEqual(uf.components, 1)

    def test_invalid_ids_do_not_partially_change_state(self) -> None:
        uf = UnionFind(4)
        for a, b in [(0, 1), (2, 3), (0, 2)]:
            uf.union(a, b)
        before = (uf.parent.copy(), uf.rank.copy(), uf.components)
        for bad in (-1, 4):
            with self.assertRaises(IndexError):
                uf.find(bad)
            for method in (uf.union, uf.connected):
                for a, b in ((3, bad), (bad, 3)):
                    with self.assertRaises(IndexError):
                        method(a, b)
                    self.assertEqual((uf.parent, uf.rank, uf.components), before)
        for value in (1.0, "1", True, None):
            bad = cast(int, value)
            with self.assertRaises(TypeError):
                uf.find(bad)
            self.assertEqual((uf.parent, uf.rank, uf.components), before)
            for method in (uf.union, uf.connected):
                for a, b in ((3, bad), (bad, 3)):
                    with self.assertRaises(TypeError):
                        method(a, b)
                    self.assertEqual((uf.parent, uf.rank, uf.components), before)

    def test_short_merge_sequences_match_explicit_groups(self) -> None:
        # Exhaust every three-call sequence on three elements, including self-unions.
        pairs = list(product(range(3), repeat=2))
        for edges in product(pairs, repeat=3):
            uf = UnionFind(3)
            groups = [{0}, {1}, {2}]
            for a, b in edges:
                left = next(group for group in groups if a in group)
                right = next(group for group in groups if b in group)
                expected_merge = left is not right
                if expected_merge:
                    left.update(right)
                    groups.remove(right)
                self.assertEqual(uf.union(a, b), expected_merge)
                self.assertEqual(uf.components, len(groups))
                for x, y in pairs:
                    expected = any(x in group and y in group for group in groups)
                    self.assertEqual(uf.connected(x, y), expected)


if __name__ == "__main__":
    unittest.main()
