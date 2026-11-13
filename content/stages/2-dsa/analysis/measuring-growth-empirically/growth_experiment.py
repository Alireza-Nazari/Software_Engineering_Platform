"""Measure full scans of prepared integer lists on CPython 3.13."""

from statistics import median
from timeit import Timer


def count_matches(items: list[int], target: int) -> int:
    matches = 0
    for item in items:
        if item == target:
            matches += 1
    return matches


def measure(items: list[int], number: int = 500) -> list[float]:
    def operation() -> int:
        return count_matches(items, -1)

    assert operation() == 0
    for _ in range(3):
        operation()  # Untimed warm-up on the same input.
    totals = Timer(operation).repeat(repeat=5, number=number)
    return [total / number for total in totals]


def main() -> None:
    previous: float | None = None
    print("n best_us median_us worst_us ratio")
    for n in (1000, 2000, 4000, 8000, 16000, 32000):
        items = list(range(n))  # Input construction is outside the timer.
        samples = measure(items)
        best = min(samples)
        ratio = "-" if previous is None else f"{best / previous:.2f}"
        print(f"{n} {best * 1e6:.2f} {median(samples) * 1e6:.2f} "
              f"{max(samples) * 1e6:.2f} {ratio}")
        print("samples_us:", [round(sample * 1e6, 2) for sample in samples])
        previous = best


if __name__ == "__main__":
    main()
