def find_with_hops(parent: list[int], x: int) -> tuple[int, int]:
    root, hops = x, 0
    while parent[root] != root:
        root = parent[root]
        hops += 1
    while parent[x] != x:
        next_x = parent[x]
        parent[x] = root
        x = next_x
    return root, hops

parent = [0, 0, 0, 2, 0, 4, 4, 6]
print("first:", find_with_hops(parent, 7))
print("parents:", parent)
print("second:", find_with_hops(parent, 7))
print("other branch:", find_with_hops(parent, 3))
