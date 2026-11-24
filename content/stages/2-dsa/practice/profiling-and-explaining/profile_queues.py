"""Compare equivalent FIFO drains. Run with CPython 3.13 on macOS or Linux."""

import argparse
import cProfile
import platform
import pstats
from collections import deque
from collections.abc import Callable
from statistics import median
from timeit import repeat
import tracemalloc


def drain_python(items: tuple[int, ...]) -> list[int]:
    queue = list(items)
    result: list[int] = []
    while queue:
        result.append(queue[0])
        for index in range(1, len(queue)):
            queue[index - 1] = queue[index]
        queue.pop()
    return result


def drain_list(items: tuple[int, ...]) -> list[int]:
    queue = list(items)
    result: list[int] = []
    while queue:
        result.append(queue.pop(0))
    return result


def drain_deque(items: tuple[int, ...]) -> list[int]:
    queue = deque(items)
    result: list[int] = []
    while queue:
        result.append(queue.popleft())
    return result


DRAINS: tuple[Callable[[tuple[int, ...]], list[int]], ...] = (
    drain_python, drain_list, drain_deque,
)


def validate() -> None:
    for items in ((), (7,), (3, 1, 3, -2)):
        for drain in DRAINS:
            assert drain(items) == list(items)


def benchmark() -> None:
    number = 3
    print("n name min_us median_us max_us")
    for size in (512, 1024, 2048):
        items = tuple(range(size))
        for drain in DRAINS:
            # Each invocation constructs a fresh queue inside the timed region.
            samples = repeat(lambda: drain(items), repeat=5, number=number)
            micros = [seconds / number * 1_000_000 for seconds in samples]
            print(size, drain.__name__,
                  f"{min(micros):.1f} {median(micros):.1f} {max(micros):.1f}")


def profile() -> None:
    items = tuple(range(2048))
    profiler = cProfile.Profile()
    profiler.enable()
    for drain in DRAINS:
        drain(items)
    profiler.disable()
    stats = pstats.Stats(profiler).strip_dirs().sort_stats(pstats.SortKey.CUMULATIVE)
    stats.print_stats("drain_|pop|popleft")


def memory() -> None:
    items = tuple(range(2048))
    print("name retained_bytes peak_bytes")
    for drain in DRAINS:
        tracemalloc.start()
        result = drain(items)
        current, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()
        assert result == list(items)
        print(drain.__name__, current, peak)
        del result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("demo", "bench", "profile", "memory"))
    mode = parser.parse_args().mode
    validate()
    if mode == "demo":
        for drain in DRAINS:
            print(drain.__name__, drain((3, 1, 3, -2)))
        return
    print(platform.python_implementation(), platform.python_version(),
          platform.system(), platform.machine())
    if mode == "bench":
        benchmark()
    elif mode == "profile":
        profile()
    else:
        memory()


if __name__ == "__main__":
    main()
