"""Reference knapsack implementations and small exhaustive cross-checks.

Python 3.13. Run this file directly; it requires no third-party packages.
Items are (positive integer weight, nonnegative integer value) pairs.
Capacity is a nonnegative integer and need not be filled exactly.
"""

from itertools import product

Item = tuple[int, int]


def validate(items: list[Item], capacity: int) -> None:
    if type(capacity) is not int or capacity < 0:
        raise ValueError("capacity must be a nonnegative integer")
    for weight, value in items:
        if type(weight) is not int or weight <= 0:
            raise ValueError("weights must be positive integers")
        if type(value) is not int or value < 0:
            raise ValueError("values must be nonnegative integers")


def knapsack_01(items: list[Item], capacity: int) -> int:
    """Return the best score with each input entry available once."""
    validate(items, capacity)
    dp = [0] * (capacity + 1)
    for weight, value in items:
        for c in range(capacity, weight - 1, -1):
            dp[c] = max(dp[c], value + dp[c - weight])
    return dp[capacity]


def knapsack_unbounded(items: list[Item], capacity: int) -> int:
    """Return the best score with unlimited copies of each type."""
    validate(items, capacity)
    dp = [0] * (capacity + 1)
    for weight, value in items:
        for c in range(weight, capacity + 1):
            dp[c] = max(dp[c], value + dp[c - weight])
    return dp[capacity]


def select_01(items: list[Item], capacity: int) -> tuple[int, list[int]]:
    """Return a score and original indices; skip the current item on ties."""
    validate(items, capacity)
    table = [[0] * (capacity + 1) for _ in range(len(items) + 1)]
    for i, (weight, value) in enumerate(items, start=1):
        for c in range(capacity + 1):
            table[i][c] = table[i - 1][c]
            if weight <= c:
                table[i][c] = max(
                    table[i][c], value + table[i - 1][c - weight]
                )
    chosen: list[int] = []
    c = capacity
    for i in range(len(items), 0, -1):
        if table[i][c] > table[i - 1][c]:
            chosen.append(i - 1)
            c -= items[i - 1][0]
    chosen.reverse()
    return table[-1][capacity], chosen


def enumerated_value(items: list[Item], capacity: int, repeatable: bool) -> int:
    """Independent small-input oracle; enumerate counts rather than DP states."""
    limits = [capacity // w if repeatable else 1 for w, _ in items]
    best = 0
    for counts in product(*(range(limit + 1) for limit in limits)):
        weight = sum(count * item[0] for count, item in zip(counts, items))
        value = sum(count * item[1] for count, item in zip(counts, items))
        if weight <= capacity:
            best = max(best, value)
    return best


def cross_check() -> int:
    choices = [(1, 0), (1, 2), (2, 3), (3, 4), (4, 5), (6, 7)]
    checked = 0
    for size in range(4):
        for inventory in product(choices, repeat=size):
            items = list(inventory)
            original = items.copy()
            for capacity in range(6):
                expected = enumerated_value(items, capacity, False)
                assert knapsack_01(items, capacity) == expected
                score, chosen = select_01(items, capacity)
                assert score == expected
                assert chosen == sorted(set(chosen))
                assert all(0 <= i < len(items) for i in chosen)
                assert sum(items[i][0] for i in chosen) <= capacity
                assert sum(items[i][1] for i in chosen) == score
                assert knapsack_unbounded(items, capacity) == enumerated_value(
                    items, capacity, True
                )
                assert items == original
                checked += 1
    return checked


def main() -> None:
    items = [(2, 3), (3, 4), (4, 5)]
    score, chosen = select_01(items, 6)
    print(f"0/1: {score}; indices: {chosen}")
    print(f"unbounded: {knapsack_unbounded(items, 6)}")
    print(f"cross-checks: {cross_check()} passed")


if __name__ == "__main__":
    main()
