def quantities(rows: list[tuple[str, int]]) -> tuple[int, ...]:
    result: list[int] = []
    for name, quantity in rows:
        result.append(quantity)
    return tuple(result)

rows: list[tuple[str, int]] = [("pen", 3), ("pad", 5)]
print(quantities(rows))
print(quantities([]))
