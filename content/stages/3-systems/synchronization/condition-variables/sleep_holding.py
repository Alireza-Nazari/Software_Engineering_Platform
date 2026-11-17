import time
from threading import Condition, Event, Thread

changed = Condition()
items: list[str] = []
sleeping = Event()

def slow_consumer() -> None:
    with changed:
        sleeping.set()
        time.sleep(0.3)  # Wrong: sleeps while holding the key.
        # Right: changed.wait_for(lambda: bool(items)) releases the lock.

worker = Thread(target=slow_consumer)
worker.start()
sleeping.wait()
start = time.monotonic()
with changed:  # The producer needs the lock to add its job.
    items.append("report")
blocked = time.monotonic() - start
worker.join()
print(f"producer was blocked at least 0.25 s: {blocked >= 0.25}")
