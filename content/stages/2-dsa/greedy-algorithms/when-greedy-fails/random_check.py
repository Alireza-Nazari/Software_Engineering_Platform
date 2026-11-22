"""Compare largest-first greedy with a DP oracle on random small coin systems."""

import random


def greedy_count(coins: list[int], amount: int) -> int | None:
    count = 0
    for coin in sorted(coins, reverse=True):
        taken, amount = divmod(amount, coin)
        count += taken
    return count if amount == 0 else None


def dp_count(coins: list[int], amount: int) -> int | None:
    best: list[int | None] = [0] + [None] * amount
    for x in range(1, amount + 1):
        options = [best[x - c] + 1 for c in coins if c <= x and best[x - c] is not None]
        best[x] = min(options) if options else None
    return best[amount]


rng = random.Random(2024)  # fixed seed: the same run every time
for _ in range(1000):
    coins = sorted(rng.sample(range(1, 11), rng.randint(2, 4)))
    amount = rng.randint(1, 30)
    if greedy_count(coins, amount) != dp_count(coins, amount):
        print("counterexample:", coins, amount,
              "greedy:", greedy_count(coins, amount), "dp:", dp_count(coins, amount))
        break
else:
    print("no difference found in 1000 random cases")
