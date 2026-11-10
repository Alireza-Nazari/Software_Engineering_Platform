def quorum_policy(n: int, w: int, r: int) -> tuple[int, int, int]:
    if n < 1 or not 1 <= w <= n or not 1 <= r <= n:
        raise ValueError("invalid replica count or threshold")
    return max(0, w + r - n), n - r, n - w

from itertools import combinations

def test_balanced_and_asymmetric() -> None:
    assert quorum_policy(3, 2, 2) == (1, 1, 1)
    assert quorum_policy(5, 4, 2) == (1, 3, 1)
    assert quorum_policy(5, 1, 5) == (1, 0, 4)
    assert quorum_policy(4, 2, 2) == (0, 2, 2)
    assert quorum_policy(5, 1, 1) == (0, 4, 4)
    assert quorum_policy(1, 1, 1) == (1, 0, 0)

def test_overlap_matches_exhaustive_small_sets() -> None:
    for n in range(1, 6):
        for w in range(1, n + 1):
            for r in range(1, n + 1):
                actual = min(
                    len(set(write_set) & set(read_set))
                    for write_set in combinations(range(n), w)
                    for read_set in combinations(range(n), r)
                )
                assert quorum_policy(n, w, r)[0] == actual

def test_invalid_thresholds() -> None:
    for args in ((0, 1, 1), (-1, 1, 1), (3, 0, 2),
                 (3, 2, 0), (3, 4, 2), (3, 2, 4)):
        try:
            quorum_policy(*args)
        except ValueError:
            continue
        raise AssertionError(f"accepted invalid policy {args}")
