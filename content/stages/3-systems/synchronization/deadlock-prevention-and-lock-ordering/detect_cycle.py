def find_cycle(wait_for: dict[str, str]) -> list[str]:
    """One outgoing edge per blocked thread; return one closed cycle."""
    finished: set[str] = set()
    for start in wait_for:
        path: list[str] = []
        position: dict[str, int] = {}
        current = start
        while current in wait_for and current not in finished:
            if current in position:
                return path[position[current]:] + [current]
            position[current] = len(path)
            path.append(current)
            current = wait_for[current]
        finished.update(path)
    return []


owners = {"A": "T1", "B": "T2"}
requests = {"T1": "B", "T2": "A"}
wait_for = {
    worker: owners[lock]
    for worker, lock in requests.items()
    if lock in owners
}
print(wait_for)
print(find_cycle(wait_for))
print(find_cycle({"T1": "T2", "T3": "T2"}))
print(find_cycle({"T1": "T1"}))
