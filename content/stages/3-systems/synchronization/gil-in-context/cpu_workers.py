"""Compare equal work; timings are observations, never test assertions."""

import argparse
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from multiprocessing import get_context
from time import perf_counter


def score(limit: int) -> int:
    total = 0
    for number in range(limit):
        total += (number % 10) ** 2
    return total


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--timings", action="store_true")
    args = parser.parse_args()
    jobs = [1_000_000] * 4

    start = perf_counter()
    serial = [score(job) for job in jobs]
    serial_seconds = perf_counter() - start

    start = perf_counter()
    with ThreadPoolExecutor(max_workers=2) as pool:
        threaded = list(pool.map(score, jobs))
    thread_seconds = perf_counter() - start

    start = perf_counter()
    with ProcessPoolExecutor(
        max_workers=2, mp_context=get_context("spawn")
    ) as pool:
        processed = list(pool.map(score, jobs))
    process_seconds = perf_counter() - start

    assert serial == threaded == processed
    print("serial:", sum(serial))
    print("threads:", sum(threaded))
    print("processes:", sum(processed))
    if args.timings:
        print(f"seconds: serial={serial_seconds:.3f}, "
              f"threads={thread_seconds:.3f}, processes={process_seconds:.3f}")


if __name__ == "__main__":
    main()
