"""Minimum coin counts with unlimited positive integer denominations."""


def minimum_coins(coins: list[int], amount: int) -> int | None:
    if amount < 0 or any(coin <= 0 for coin in coins):
        raise ValueError("Use a nonnegative amount and positive coin values")
    unreachable = amount + 1
    best = [0] + [unreachable] * amount
    for subtotal in range(1, amount + 1):
        for coin in coins:
            if coin <= subtotal:
                best[subtotal] = min(best[subtotal], 1 + best[subtotal - coin])
    return None if best[amount] == unreachable else best[amount]


coins = [1, 4, 5]
print([minimum_coins(coins, amount) for amount in range(9)])
print(minimum_coins([4, 5], 8))
print(minimum_coins([4, 5], 3))
print(minimum_coins([], 0))
