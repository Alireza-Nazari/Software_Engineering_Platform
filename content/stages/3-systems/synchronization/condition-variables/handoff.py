from threading import Condition, Thread

changed = Condition()
items: list[str] = []
received: list[str] = []

def consume() -> None:
    with changed:
        while not items:
            changed.wait()
        item = items.pop()
    received.append(item.upper())  # Process after releasing the lock.

worker = Thread(target=consume)
worker.start()
with changed:
    items.append("report")
    changed.notify()
worker.join()
print(received)
