def quantity_snapshot(stock: dict[str, int]) -> tuple[int, ...]:
    counts: list[int] = []
    for name in sorted(stock):
        counts.append(stock[name])
    return tuple(counts)
