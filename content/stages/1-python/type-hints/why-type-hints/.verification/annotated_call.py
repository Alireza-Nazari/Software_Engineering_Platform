def remember(items: list[int], value: int) -> None:
    items.append(value)

counts: list[int] = [2]
remember(counts, 3)
print(counts)
