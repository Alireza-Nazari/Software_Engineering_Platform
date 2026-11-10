def trace(previous: list[str], current: list[str]) -> list[str]:
    if len(previous) != len(current):
        raise ValueError("compare the same steps")
    changed_parent = False
    states: list[str] = []
    for old, new in zip(previous, current):
        changed_parent = changed_parent or old != new
        states.append("RUN" if changed_parent else "HIT")
    return states
