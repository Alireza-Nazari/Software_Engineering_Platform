"""Find the first failure in a small, explicitly bounded search."""

from itertools import product


def greedy_count(coins: list[int], amount: int) -> int | None:
    count = 0
    for coin in sorted(coins, reverse=True):
        taken, amount = divmod(amount, coin)
        count += taken
    return count if amount == 0 else None


def exhaustive_count(coins: list[int], amount: int) -> int | None:
    best: int | None = None
    ranges = [range(amount // coin + 1) for coin in coins]
    for counts in product(*ranges):
        total = sum(coin * count for coin, count in zip(coins, counts))
        if total == amount and (best is None or sum(counts) < best):
            best = sum(counts)
    return best


coins = [1, 4, 5]
for amount in range(1, 21):
    greedy = greedy_count(coins, amount)
    exact = exhaustive_count(coins, amount)
    if greedy != exact:
        print("first failure:", amount)
        print("greedy:", greedy, "exact:", exact)
        break

print("without the 1:", greedy_count([4, 5], 8), exhaustive_count([4, 5], 8))
