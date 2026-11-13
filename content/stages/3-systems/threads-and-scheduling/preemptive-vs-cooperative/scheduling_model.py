from collections import deque


def schedule(work: dict[str, int], quantum: int | None) -> list[str]:
    if quantum is not None and quantum < 1:
        raise ValueError("quantum must be positive")
    if any(units < 0 for units in work.values()):
        raise ValueError("work must be nonnegative")
    ready = deque((name, units) for name, units in work.items() if units)
    trace: list[str] = []
    while ready:
        name, remaining = ready.popleft()
        used = remaining if quantum is None else min(remaining, quantum)
        trace.extend([name] * used)
        remaining -= used
        if remaining:
            ready.append((name, remaining))
    return trace


if __name__ == "__main__":
    jobs = {"A": 4, "B": 2}
    for label, quantum in [("cooperative (finish only)", None), ("preemptive (quantum 1)", 1)]:
        trace = schedule(jobs, quantum)
        print(label + ":", " ".join(trace))
        print("B first runs at unit", trace.index("B"))
