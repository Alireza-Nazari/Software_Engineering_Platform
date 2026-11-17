from threading import Condition, Event, Thread

def run(fixed: bool) -> str:
    changed = Condition()
    items: list[str] = []
    checked = Event()  # The consumer has looked at the inbox.
    published = Event()  # The producer has finished.
    result: list[str] = []

    def consume() -> None:
        if fixed:
            with changed:
                checked.set()  # The producer still needs the lock to run.
                got = changed.wait_for(lambda: bool(items), timeout=0.5)
                result.append(f"got {items.pop()}" if got else "timed out")
        else:
            with changed:
                empty = not items
            checked.set()  # Gap: the lock is free, but the consumer is not waiting yet.
            published.wait()
            with changed:
                if empty:
                    changed.wait(timeout=0.5)  # Waits for a call that already happened.
                result.append(f"timed out with {len(items)} job still in the inbox")

    def produce() -> None:
        checked.wait()
        with changed:
            items.append("report")
            changed.notify()
        published.set()

    worker = Thread(target=consume)
    producer = Thread(target=produce)
    worker.start()
    producer.start()
    worker.join()
    producer.join()
    return result[0]

print("broken:", run(False))
print("fixed: ", run(True))
