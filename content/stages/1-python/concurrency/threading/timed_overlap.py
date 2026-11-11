from threading import Thread
from time import perf_counter, sleep


def wait_for_reply() -> None:
    sleep(0.2)  # Stand-in for a blocking network call.


start = perf_counter()
for _ in range(5):
    wait_for_reply()
sequential = perf_counter() - start

start = perf_counter()
workers = [Thread(target=wait_for_reply) for _ in range(5)]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()
threaded = perf_counter() - start

print(f"sequential ≈ {sequential:.1f} s")
print(f"threaded   ≈ {threaded:.1f} s")
