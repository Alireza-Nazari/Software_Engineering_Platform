from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from time import perf_counter, process_time, sleep


def wait_job(size: int) -> int:
    sleep(0.05)  # Model an external wait; this is not a network benchmark.
    return size


def cpu_job(size: int) -> int:
    total = 0
    for value in range(size):
        total += value % 17
    return total


def measure(job: Callable[[int], int], threaded: bool) -> None:
    inputs = [500_000] * 4
    wall_start = perf_counter()
    cpu_start = process_time()
    if threaded:
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(job, inputs))
    else:
        results = [job(size) for size in inputs]
    cpu = process_time() - cpu_start
    wall = perf_counter() - wall_start
    mode = "threads" if threaded else "serial"
    print(f"{job.__name__} {mode}: total={sum(results)}, wall={wall:.3f}s, cpu={cpu:.3f}s")


if __name__ == "__main__":
    for work in (wait_job, cpu_job):
        measure(work, False)
        measure(work, True)
