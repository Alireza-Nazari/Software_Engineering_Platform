from collections.abc import Callable
import platform
from statistics import median
from timeit import Timer

def linear_contains(values: list[int], target: int) -> bool:
    for value in values:
        if value == target:
            return True
    return False

def measure(job: Callable[[], bool]) -> tuple[int, list[float]]:
    timer = Timer(job)
    number, _ = timer.autorange()
    samples = timer.repeat(repeat=5, number=number)
    return number, [elapsed * 1_000_000 / number for elapsed in samples]

def compare_size(n: int) -> None:
    values = list(range(n))
    prepared_set = set(values)
    for target in [0, n // 2, n - 1, -1]:
        assert linear_contains(values, target) == (target in values)
        assert (target in values) == (target in prepared_set)

    jobs: list[tuple[str, Callable[[], bool]]] = [
        ("custom", lambda: linear_contains(values, -1)),
        ("list", lambda: -1 in values),
        ("set", lambda: -1 in prepared_set),
    ]
    for name, job in jobs:
        number, samples = measure(job)
        rounded = [round(value, 3) for value in samples]
        print(f"n={n} {name} loops={number} us/query={rounded}")
        print(f"  min={min(samples):.3f} median={median(samples):.3f} "
              f"max={max(samples):.3f}")

def main() -> None:
    print(platform.python_implementation(), platform.python_version(),
          platform.system(), platform.release(), platform.machine())
    print("boundary=lookup-only case=miss repeat=5 GC=timeit-default")
    for n in [256, 1024, 4096]:
        compare_size(n)

if __name__ == "__main__":
    main()
