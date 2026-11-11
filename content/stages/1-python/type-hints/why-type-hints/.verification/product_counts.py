def usable_counts(values: list[int]) -> list[int]:
    result: list[int] = []
    for value in values:
        if value >= 0:
            result.append(value)
    return result

def frequencies(names: list[str]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for name in names:
        counts[name] = counts.get(name, 0) + 1
    return counts

print(usable_counts([3, -1, 0, 8]))
print(frequencies(["pen", "pad", "pen"]))
