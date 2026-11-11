def score(limit: int) -> int:
    return sum(number * number for number in range(limit))


limits = [4, 5, 6]
print([score(limit) for limit in limits])
