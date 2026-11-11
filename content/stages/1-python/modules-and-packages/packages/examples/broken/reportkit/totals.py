def _check(values: list[int]) -> bool:
    return all(value >= 0 for value in values)

def total(values: list[int]) -> int:
    if not _check(values):
        raise ValueError("counts must be nonnegative")
    return sum(values)
