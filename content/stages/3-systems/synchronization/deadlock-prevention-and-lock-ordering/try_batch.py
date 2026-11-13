def try_batch(
    owners: dict[str, str], worker: str, requested: list[str]
) -> bool:
    """Sequential model: worker enters with no locks held."""
    acquired: list[str] = []
    for lock in dict.fromkeys(requested):
        if lock in owners:
            for held in reversed(acquired):
                del owners[held]
            return False
        owners[lock] = worker
        acquired.append(lock)
    return True


owners = {"B": "T2"}
print(try_batch(owners, "T1", ["A", "B"]))
print(owners)
del owners["B"]  # T2 finishes its independent work.
print(try_batch(owners, "T1", ["A", "B"]))
print(owners)
for held in ("B", "A"):
    del owners[held]
print(owners)
