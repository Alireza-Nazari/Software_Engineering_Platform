"""Small, repeatable workload for the lesson's profiling and timing commands."""


def blocked_rows(ids: list[int], blocked: list[int]) -> list[int]:
    return [value for value in ids if value in blocked]


def indexed_rows(ids: list[int], blocked: list[int]) -> list[int]:
    blocked_set = set(blocked)
    return [value for value in ids if value in blocked_set]


IDS = list(range(1000)) * 2
BLOCKED = list(range(0, 1000, 4))


def main() -> None:
    baseline = blocked_rows(IDS, BLOCKED)
    candidate = indexed_rows(IDS, BLOCKED)
    assert baseline == candidate
    print("baseline rows:", len(baseline))
    print("candidate rows:", len(candidate))
    print("same result:", baseline == candidate)


if __name__ == "__main__":
    main()
