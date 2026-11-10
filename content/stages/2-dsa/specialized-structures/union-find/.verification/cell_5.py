def group_records(n: int, matches: list[tuple[int, int]]) -> list[list[int]]:
    if n < 0:
        raise ValueError("n must be nonnegative")
    for a, b in matches:
        if not (0 <= a < n and 0 <= b < n):
            raise IndexError("element ID out of range")
    parent = list(range(n))
    rank = [0] * n

    def find(x: int) -> int:
        root = x
        while parent[root] != root:
            root = parent[root]
        while parent[x] != x:
            next_x = parent[x]
            parent[x] = root
            x = next_x
        return root

    for a, b in matches:
        ra, rb = find(a), find(b)
        if ra == rb:
            continue
        if rank[ra] < rank[rb]:
            ra, rb = rb, ra
        parent[rb] = ra
        if rank[ra] == rank[rb]:
            rank[ra] += 1

    groups: dict[int, list[int]] = {}
    for record in range(n):
        groups.setdefault(find(record), []).append(record)
    return list(groups.values())

print(group_records(6, [(0, 1), (2, 3), (1, 2), (3, 0)]))
print(group_records(0, []))
