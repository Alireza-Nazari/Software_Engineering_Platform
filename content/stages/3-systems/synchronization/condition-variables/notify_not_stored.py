from threading import Condition

changed = Condition()
items: list[str] = []
with changed:
    changed.notify()
    changed.notify()  # Two notifications, nobody waiting.
    print("wait after notifying twice:", changed.wait(timeout=0.2))
    items.append("report")  # No notification at all, but the state is stored.
    print("wait_for after storing a job:", changed.wait_for(lambda: bool(items), timeout=0.2))
