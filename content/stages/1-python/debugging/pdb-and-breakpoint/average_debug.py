def average(values: list[int]) -> float:
    total = sum(values)
    count = len(values)
    return total / count  # Intentional bug: the empty case has no defined policy.

def report() -> float:
    samples: list[int] = []
    return average(samples)

print(report())
