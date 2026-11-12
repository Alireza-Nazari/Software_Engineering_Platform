"""Run the eight hand-worked examples with Python 3.13 or later."""


def first_at_least(values: list[int], limit: int) -> int | None:
    """Return the earliest qualifying index, or None; leave values unchanged."""
    for index, value in enumerate(values):
        if value >= limit:
            return index
    return None


def main() -> None:
    cases: list[tuple[list[int], int, int | None]] = [
        ([7, 12, 9, 12], 10, 1),
        ([9], 9, 0),
        ([8], 9, None),
        ([], 9, None),
        ([12, 12], 10, 0),
        ([12, 10], 10, 0),
        ([-5, -2, -8], -3, 1),
        ([1, 2, 9], 9, 2),
    ]
    for values, limit, expected in cases:
        before = values.copy()
        actual = first_at_least(values, limit)
        assert actual == expected, (values, limit, expected, actual)
        assert values == before, "The input changed"
    print("8 examples passed; inputs unchanged")


if __name__ == "__main__":
    main()
