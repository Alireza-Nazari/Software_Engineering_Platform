from queue import Queue
from threading import Thread
from time import sleep

results: Queue[str] = Queue()


def fetch(label: str) -> None:
    sleep(0.02)  # Stand-in for a blocking I/O call; not a synchronization rule.
    results.put(f"{label}: ready")


workers = [Thread(target=fetch, args=(name,)) for name in ("alpha", "beta")]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print(sorted(results.get_nowait() for _ in workers))
