def total_cost(prices: list[int]) -> int:
    total = 0
    for price in prices:
        total += price
    return total

print(total_cost([20, 20, 20]))
