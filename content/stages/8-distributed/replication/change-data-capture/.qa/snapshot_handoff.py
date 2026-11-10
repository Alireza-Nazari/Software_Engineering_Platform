snapshot: dict[int, int] = {7: 1200}
boundary = 10
retained: list[tuple[int, int, int]] = [(11, 7, 1350), (12, 8, 800)]

def rebuild(start_after: int) -> dict[int, int]:
    result = dict(snapshot)
    for position, key, price in retained:
        if position > start_after:
            result[key] = price
    return result

print("gap:", sorted(rebuild(11).items()))
print("covered:", sorted(rebuild(boundary).items()))
