def root(parent: list[int], x: int) -> int:
    while parent[x] != x:
        x = parent[x]
    return x

parent = [0, 0, 0, 2, 4]
print("before:", root(parent, 0) == root(parent, 3))
parent[2] = 4  # BUG: 2 is not a root, so this detaches a subtree.
print("broken:", root(parent, 0) == root(parent, 3))

parent = [0, 0, 0, 2, 4]
ra, rb = root(parent, 2), root(parent, 4)
parent[rb] = ra  # For this state, root 0 also has the higher rank.
print("fixed:", root(parent, 0) == root(parent, 3))
print("joined:", root(parent, 3) == root(parent, 4))
