"""Trace largest-first change; this rule is deliberately not always optimal."""


def greedy_change(coins: list[int], amount: int) -> list[int] | None:
    if amount < 0 or any(coin <= 0 for coin in coins):
        raise ValueError("Use a nonnegative amount and positive coin values")
    remaining = amount
    chosen: list[int] = []
    for coin in sorted(coins, reverse=True):
        while coin <= remaining:
            chosen.append(coin)
            remaining -= coin
    return chosen if remaining == 0 else None


print(greedy_change([1, 4, 5], 8))
print(greedy_change([4, 5], 8))
print(greedy_change([1, 4, 5], 0))
