"""Compare duplicate detectors; run with Python 3.13 or later.

Timing output varies. --profile runs a fixed workload without timeit so a
profiler can locate algorithm work without timing-loop bookkeeping.
"""

import argparse
from collections.abc import Callable
from timeit import repeat


def duplicate_brute(values: list[int]) -> bool:
    for i in range(len(values)):
        for j in range(i + 1, len(values)):
            if values[i] == values[j]:
                return True
    return False


def duplicate_fast(values: list[int]) -> bool:
    seen: set[int] = set()
    for value in values:
        if value in seen:
            return True
        seen.add(value)
    return False


def duplicate_builtin(values: list[int]) -> bool:
    return len(set(values)) != len(values)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", action="store_true")
    args = parser.parse_args()
    candidates: list[tuple[str, Callable[[list[int]], bool]]] = [
        ("brute", duplicate_brute),
        ("incremental", duplicate_fast),
        ("builtin", duplicate_builtin),
    ]
    for size in [10, 100, 1000]:
        distinct = list(range(size))
        early = [0, 0] + list(range(2, size))
        late = list(range(size - 1)) + [size - 2]
        for label, values, expected in [
            ("distinct", distinct, False),
            ("early", early, True),
            ("late", late, True),
        ]:
            for name, function in candidates:
                before = values.copy()
                assert function(values) == expected
                assert values == before
                if args.profile:
                    for _ in range(20):
                        function(values)
                else:
                    # Bind the current function/input; include its helper construction.
                    def call() -> bool:
                        return function(values)

                    samples = repeat(call, number=20, repeat=5)
                    print(
                        f"n={size:4d} {label:8s} {name:11s} "
                        f"min={min(samples) / 20:.9f} "
                        f"max={max(samples) / 20:.9f} seconds/call"
                    )
    if args.profile:
        print("profile workload complete")


if __name__ == "__main__":
    main()
