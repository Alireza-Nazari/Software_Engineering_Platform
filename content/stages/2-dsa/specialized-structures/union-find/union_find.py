"""Union by rank with full path compression; Python 3.13."""

class UnionFind:
    def __init__(self, n: int) -> None:
        if n < 0:
            raise ValueError("n must be nonnegative")
        self.parent: list[int] = list(range(n))
        self.rank: list[int] = [0] * n
        self.components = n

    def _check(self, x: int) -> None:
        if not 0 <= x < len(self.parent):
            raise IndexError("element ID out of range")

    def find(self, x: int) -> int:
        self._check(x)
        root = x
        while self.parent[root] != root:
            root = self.parent[root]
        while self.parent[x] != x:
            next_x = self.parent[x]
            self.parent[x] = root
            x = next_x
        return root

    def union(self, a: int, b: int) -> bool:
        self._check(a)
        self._check(b)
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return False
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1
        self.components -= 1
        return True

    def connected(self, a: int, b: int) -> bool:
        self._check(a)
        self._check(b)
        return self.find(a) == self.find(b)



def main() -> None:
    uf = UnionFind(5)
    for a, b in [(0, 1), (2, 3), (0, 2)]:
        print("merged:", uf.union(a, b), "groups:", uf.components)
    print("before find:", uf.parent)
    print("connected:", uf.connected(1, 3))
    print("after find:", uf.parent)
    print("ranks:", uf.rank)
    print("repeat:", uf.union(3, 1), "groups:", uf.components)
    try:
        uf.find(-1)
    except IndexError as error:
        print(type(error).__name__ + ":", error)


if __name__ == "__main__":
    main()
