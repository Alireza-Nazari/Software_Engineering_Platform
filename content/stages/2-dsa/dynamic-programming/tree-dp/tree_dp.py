def choose_tasks(
    weights: list[int], edges: list[tuple[int, int]], root: int = 0
) -> tuple[int, list[int]]:
    n = len(weights)
    if n == 0:
        if edges or root != 0:
            raise ValueError("invalid empty tree")
        return 0, []
    if not 0 <= root < n or len(edges) != n - 1:
        raise ValueError("expected a root and n - 1 edges")

    neighbors: list[list[int]] = [[] for _ in weights]
    for u, v in edges:
        if not (0 <= u < n and 0 <= v < n) or u == v:
            raise ValueError("invalid edge endpoint")
        neighbors[u].append(v)
        neighbors[v].append(u)

    parent = [-2] * n  # -2 means undiscovered; -1 marks the root.
    parent[root] = -1
    children: list[list[int]] = [[] for _ in weights]
    order: list[int] = []
    pending = [root]
    while pending:
        u = pending.pop()
        order.append(u)
        for v in neighbors[u]:
            if v == parent[u]:
                continue
            if parent[v] != -2:
                raise ValueError("cycle or repeated edge")
            parent[v] = u
            children[u].append(v)
            pending.append(v)
    if len(order) != n:
        raise ValueError("tree must be connected")

    skip = [0] * n
    take = weights.copy()
    for u in reversed(order):
        for v in children[u]:
            skip[u] += max(skip[v], take[v])
            take[u] += skip[v]

    chosen = [False] * n
    decisions = [(root, False)]
    while decisions:
        u, parent_taken = decisions.pop()
        take_u = not parent_taken and take[u] > skip[u]
        chosen[u] = take_u
        for v in children[u]:
            decisions.append((v, take_u))

    selected = [u for u in range(n) if chosen[u]]
    return max(skip[root], take[root]), selected


if __name__ == "__main__":
    weights = [4, 5, 3, 4, 1, 6]
    edges = [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5)]
    score, selected = choose_tasks(weights, edges)
    print("score:", score)
    print("selected:", selected)
    print("empty:", choose_tasks([], []))
    print("negative:", choose_tasks([-4, -2], [(0, 1)]))
    try:
        choose_tasks([1, 1, 1, 1], [(0, 1), (1, 2), (2, 0)])
    except ValueError as error:
        print("rejected:", error)
