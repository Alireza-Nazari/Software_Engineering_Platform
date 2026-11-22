"""Check the teaching implementation against a set and inspect every level."""

from random import Random

from skip_list import Node, SkipSet


def check_structure(scores: SkipSet, expected: set[int]) -> None:
    levels: list[list[Node]] = []
    for level in range(len(scores.head.forward)):
        nodes: list[Node] = []
        seen: set[Node] = set()
        node = scores.head.forward[level]
        while node is not None:
            assert node not in seen, "A forward chain contains a cycle"
            assert len(node.forward) > level, "Node lacks this level's slot"
            seen.add(node)
            nodes.append(node)
            node = node.forward[level]
        keys = [item.key for item in nodes]
        assert keys == sorted(set(keys)), "Keys must increase strictly"
        levels.append(nodes)

    assert [node.key for node in levels[0]] == sorted(expected)
    for level, nodes in enumerate(levels):
        # Compare node identities: upper levels must link the same objects.
        assert nodes == [node for node in levels[0] if len(node.forward) > level]


def check_boundaries() -> None:
    try:
        SkipSet(max_height=0)
    except ValueError:
        pass
    else:
        raise AssertionError("A zero height cap must be rejected")

    scores = SkipSet()
    assert not scores.contains(0)
    assert not scores.discard(0)
    assert scores.between(-10, 10) == []
    for key in (-5, 0, 10):
        assert scores.add(key)
        assert not scores.add(key)
    assert scores.between(-5, 10) == [-5, 0]
    assert scores.between(0, 0) == []
    assert scores.between(10, -5) == []
    for key in (-5, 0, 10):
        assert scores.discard(key)
        assert not scores.contains(key)
    check_structure(scores, set())


def check_mixed_updates() -> None:
    for cap in (1, 2, 8):
        for seed in range(6):
            scores = SkipSet(max_height=cap, seed=seed)
            expected: set[int] = set()
            operations = Random(100 + seed)
            for _ in range(100):
                key = operations.randrange(-20, 21)
                if operations.randrange(2):
                    assert scores.add(key) == (key not in expected)
                    expected.add(key)
                else:
                    assert scores.discard(key) == (key in expected)
                    expected.discard(key)
                check_structure(scores, expected)
                for target in range(-21, 22):
                    assert scores.contains(target) == (target in expected)
                low, high = operations.randrange(-22, 23), operations.randrange(-22, 23)
                assert scores.between(low, high) == sorted(
                    value for value in expected if low <= value < high
                )
            for key in sorted(expected):
                assert scores.discard(key)
                expected.remove(key)
                check_structure(scores, expected)


def check_diagram_trace() -> None:
    scores = SkipSet(max_height=2, seed=1)
    a, b, c = Node(10, 1), Node(30, 2), Node(50, 1)
    scores.head.forward = [a, b]
    a.forward[0] = b
    b.forward[0] = c
    check_structure(scores, {10, 30, 50})
    assert scores._predecessors(40) == [b, b]
    assert not scores.contains(40)

    assert scores.add(40)
    inserted = b.forward[0]
    assert inserted is not None and len(inserted.forward) == 2
    assert b.forward[1] is inserted
    assert inserted.forward == [c, None]
    check_structure(scores, {10, 30, 40, 50})

    assert scores._predecessors(30) == [a, scores.head]
    assert scores.discard(30)
    assert scores.head.forward[1] is inserted
    assert a.forward[0] is inserted
    check_structure(scores, {10, 40, 50})

    # A stale upper link would send this insertion through the deleted node.
    assert scores.add(35)
    assert scores.between(0, 100) == [10, 35, 40, 50]
    check_structure(scores, {10, 35, 40, 50})


if __name__ == "__main__":
    check_boundaries()
    check_mixed_updates()
    check_diagram_trace()
    print("skip-list checks passed (3 caps, 6 seeds, 1,800 updates, diagram trace)")
