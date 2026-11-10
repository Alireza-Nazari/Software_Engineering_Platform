def find(parent: list[int], x: int) -> int:
    if not 0 <= x < len(parent):
        raise IndexError("element ID out of range")
    root = x
    while parent[root] != root:
        root = parent[root]
    while parent[x] != x:
        next_x = parent[x]
        parent[x] = root
        x = next_x
    return root

def test_root_and_singleton() -> None:
    parent = [0]
    assert find(parent, 0) == 0
    assert parent == [0]

def test_compresses_the_whole_visited_path() -> None:
    parent = [0, 0, 1, 2, 4]
    assert find(parent, 3) == 0
    assert parent == [0, 0, 0, 0, 4]

def test_leaves_an_unvisited_branch_alone() -> None:
    parent = [0, 0, 1, 2, 1, 4, 6]
    assert find(parent, 3) == 0
    assert parent == [0, 0, 0, 0, 1, 4, 6]

def test_root_need_not_be_zero() -> None:
    parent = [1, 2, 2, 3]
    assert find(parent, 0) == 2
    assert parent == [2, 2, 2, 3]

def test_invalid_ids_leave_state_unchanged() -> None:
    for x in (-1, 3):
        parent = [0, 0, 1]
        before = parent.copy()
        try:
            find(parent, x)
        except IndexError:
            pass
        else:
            raise AssertionError("invalid ID accepted")
        assert parent == before

def test_empty_forest_has_no_valid_id() -> None:
    try:
        find([], 0)
    except IndexError:
        pass
    else:
        raise AssertionError("empty forest accepted an element")

def test_long_path_uses_no_recursion() -> None:
    parent = [0] + list(range(3000))
    assert find(parent, 3000) == 0
    assert all(p == 0 for p in parent)
