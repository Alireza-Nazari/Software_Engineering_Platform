def root(parent: list[int], x: int) -> int:
    while parent[x] != x:
        x = parent[x]
    return x

def union(parent: list[int], rank: list[int], a: int, b: int) -> bool:
    ra, rb = root(parent, a), root(parent, b)
    if ra == rb:
        return False
    if rank[ra] < rank[rb]:
        ra, rb = rb, ra
    parent[rb] = ra
    if rank[ra] == rank[rb]:
        rank[ra] += 1
    return True

def test_tie_increases_only_winner_rank() -> None:
    parent = [0, 1]
    rank = [0, 0]
    assert union(parent, rank, 0, 1) is True
    assert parent == [0, 0]
    assert rank == [1, 0]

def test_duplicate_and_self_union_are_noops() -> None:
    parent = [0, 0, 2]
    rank = [1, 0, 0]
    assert union(parent, rank, 1, 0) is False
    assert union(parent, rank, 2, 2) is False
    assert parent == [0, 0, 2]
    assert rank == [1, 0, 0]

def test_smaller_rank_first_does_not_win() -> None:
    parent = [0, 1, 1]
    rank = [0, 1, 0]
    assert union(parent, rank, 0, 2) is True
    assert parent == [1, 1, 1]
    assert rank == [0, 1, 0]

def test_links_roots_without_splitting_old_group() -> None:
    parent = [0, 0, 0, 2, 4]
    rank = [2, 0, 1, 0, 0]
    assert union(parent, rank, 3, 4) is True
    assert parent == [0, 0, 0, 2, 0]
    assert rank == [2, 0, 1, 0, 0]
    assert all(root(parent, x) == 0 for x in range(5))

def test_count_tracks_successful_merges() -> None:
    parent = list(range(5))
    rank = [0] * 5
    count = 5
    for a, b in [(0, 1), (2, 3), (1, 3), (3, 0), (4, 4)]:
        if union(parent, rank, a, b):
            count -= 1
    assert count == 2
    assert rank == [2, 0, 1, 0, 0]

def test_adding_singletons_does_not_inflate_rank() -> None:
    parent = list(range(8))
    rank = [0] * 8
    for x in range(1, 8):
        assert union(parent, rank, 0, x) is True
    assert rank[0] == 1
    assert parent == [0] * 8
