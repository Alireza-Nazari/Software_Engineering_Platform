def find(parent: list[int], x: int) -> int:
    root = x
    while parent[root] != root:
        root = parent[root]
    while parent[x] != x:
        next_x = parent[x]  # Save the route before replacing the link.
        parent[x] = root
        x = next_x
    return root

parent = [0, 0, 0, 2, 4]
print("before:", parent)
print("root:", find(parent, 3))
print("after:", parent)
