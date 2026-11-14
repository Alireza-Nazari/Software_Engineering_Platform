from collections.abc import Callable

def trial(recheck: bool) -> str:
    items: list[str] = []
    calls = 0

    def simulated_wait() -> None:
        nonlocal calls
        calls += 1
        if calls == 2:
            items.append("job")

    wait: Callable[[], None] = simulated_wait
    if recheck:
        while not items:
            wait()
    elif not items:
        wait()
    try:
        return f"{items.pop()} after {calls} waits"
    except IndexError:
        return f"empty removal after {calls} wait"

print(trial(False))
print(trial(True))
