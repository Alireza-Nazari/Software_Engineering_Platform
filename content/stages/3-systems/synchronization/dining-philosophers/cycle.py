"""Replay one bad schedule without blocking a real thread."""

n = 5
owner: list[int | None] = [None] * n
for philosopher in range(n):
    owner[philosopher] = philosopher  # Everyone takes the left fork first.

print("owners:", owner)
for philosopher in range(n):
    wanted = (philosopher + 1) % n
    print(f"P{philosopher} waits for F{wanted}, held by P{owner[wanted]}")
print("can eat:", [p for p in range(n) if owner[(p + 1) % n] is None])
