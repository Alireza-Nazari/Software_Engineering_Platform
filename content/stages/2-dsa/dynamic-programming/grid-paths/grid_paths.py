"""Count exact right/down routes through a rectangular board."""


def count_routes(layout: list[str]) -> int:
    if not layout:
        return 0
    cols = len(layout[0])
    if any(len(row) != cols for row in layout):
        raise ValueError("layout must be rectangular")
    if any(cell not in ".#" for row in layout for cell in row):
        raise ValueError("use only '.' and '#'")
    if cols == 0:
        return 0
    dp = [0] * cols
    dp[0] = 1
    for row in layout:
        for c, cell in enumerate(row):
            if cell == "#":
                dp[c] = 0
            elif c > 0:
                dp[c] += dp[c - 1]
    return dp[-1]


if __name__ == "__main__":
    print(count_routes(["....", ".#..", "...."]))
    print(count_routes([".#."]))
    print(count_routes(["."]))
