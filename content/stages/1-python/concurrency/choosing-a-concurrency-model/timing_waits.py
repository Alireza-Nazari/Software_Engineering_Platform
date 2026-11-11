from concurrent.futures import ThreadPoolExecutor
from time import perf_counter, sleep


def wait_for_data(job: int) -> int:
    sleep(0.2)  # Stand-in for a blocking I/O call.
    return job


jobs = [1, 2, 3, 4]

start = perf_counter()
sequential = [wait_for_data(job) for job in jobs]
print(f"sequential: {perf_counter() - start:.1f} s")

start = perf_counter()
with ThreadPoolExecutor(max_workers=4) as pool:
    threaded = list(pool.map(wait_for_data, jobs))
print(f"threads:    {perf_counter() - start:.1f} s")

print(sequential == threaded)
