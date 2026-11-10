parent = [0, 0, 2, 2, 4]

def root(x: int) -> int:
    while parent[x] != x:
        x = parent[x]
    return x

print(root(0) == root(1))
print(root(1) == root(3))
