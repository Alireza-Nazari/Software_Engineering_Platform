def has_write_quorum(members: set[str], replies: list[str], required: int) -> bool:
    if not 1 <= required <= len(members):
        raise ValueError("invalid W")
    eligible = set(replies) & members
    return len(eligible) >= required

def test_duplicate_does_not_create_a_second_witness() -> None:
    assert not has_write_quorum({"A", "B", "C"}, ["A", "A"], 2)

def test_outsider_does_not_count() -> None:
    assert not has_write_quorum({"A", "B", "C"}, ["A", "X"], 2)
    assert not has_write_quorum({"A", "B", "C"}, ["X", "Y"], 2)

def test_enough_distinct_eligible_replicas() -> None:
    assert has_write_quorum({"A", "B", "C"}, ["B", "A", "B", "X"], 2)
    assert not has_write_quorum({"A", "B", "C"}, [], 1)

def test_inputs_unchanged() -> None:
    members = {"A", "B", "C"}
    replies = ["B", "A", "A", "X"]
    has_write_quorum(members, replies, 2)
    assert members == {"A", "B", "C"}
    assert replies == ["B", "A", "A", "X"]

def test_invalid_thresholds() -> None:
    for members, required in ((set(), 1), ({"A"}, 0), ({"A"}, 2)):
        try:
            has_write_quorum(members, [], required)
        except ValueError:
            continue
        raise AssertionError("accepted invalid W")
