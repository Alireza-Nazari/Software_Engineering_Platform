"""Compare serial and process-based batches without duplicating the worker."""

import argparse
import multiprocessing as mp
from math import isqrt
from time import perf_counter


def count_primes(bounds: tuple[int, int]) -> int:
    start, stop = bounds
    total = 0
    for number in range(max(2, start), stop):
        if all(number % divisor for divisor in range(2, isqrt(number) + 1)):
            total += 1
    return total


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--benchmark", action="store_true")
    args = parser.parse_args()
    if args.limit < 2 or args.workers < 1:
        parser.error("limit must be at least 2 and workers at least 1")

    width = max(1, (args.limit - 2 + 7) // 8)
    batches = [(start, min(start + width, args.limit))
               for start in range(2, args.limit, width)]

    started = perf_counter()
    expected = sum(map(count_primes, batches))
    serial_seconds = perf_counter() - started

    ctx = mp.get_context("spawn")
    started = perf_counter()
    with ctx.Pool(processes=args.workers) as pool:
        actual = sum(pool.imap_unordered(count_primes, batches, chunksize=1))
    parallel_seconds = perf_counter() - started

    assert actual == expected
    print(f"primes below {args.limit}: {actual}")
    print("matches serial:", actual == expected)
    if args.benchmark:
        print(f"serial: {serial_seconds:.4f} s")
        print(f"processes: {parallel_seconds:.4f} s")


if __name__ == "__main__":
    main()
