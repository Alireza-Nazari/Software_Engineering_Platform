"""Give every fork a stable rank shared by every caller."""


def fork_order(philosopher: int, n: int) -> tuple[int, int]:
    if n < 3 or not 0 <= philosopher < n:
        raise ValueError("need n >= 3 and a valid philosopher")
    left, right = philosopher, (philosopher + 1) % n
    return min(left, right), max(left, right)


for philosopher in range(5):
    first, second = fork_order(philosopher, 5)
    print(f"P{philosopher}: F{first} then F{second}")
