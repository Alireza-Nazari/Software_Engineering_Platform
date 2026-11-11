from threading import Thread
from time import perf_counter


def count(n: int) -> None:
    while n:
        n -= 1


N = 10_000_000

start = perf_counter()
count(N)
count(N)
sequential = perf_counter() - start

start = perf_counter()
workers = [Thread(target=count, args=(N,)) for _ in range(2)]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()
threaded = perf_counter() - start

print(f"sequential ≈ {sequential:.1f} s")
print(f"2 threads  ≈ {threaded:.1f} s")
print(f"ratio ≈ {threaded / sequential:.1f}")
