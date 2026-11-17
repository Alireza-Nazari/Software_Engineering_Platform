import time
from threading import Condition, Thread

def run(use_while: bool) -> list[str]:
    changed = Condition()
    items: list[str] = []
    waiting = 0
    outcomes: list[str] = []

    def consume() -> None:
        nonlocal waiting
        with changed:
            waiting += 1
            if use_while:
                while not items:
                    if not changed.wait(timeout=0.5):
                        outcomes.append("no job, timed out")
                        return
            elif not items:
                changed.wait()
            try:
                outcomes.append(items.pop())
            except IndexError:
                outcomes.append("IndexError")
                raise

    workers = [Thread(target=consume, name=f"consumer-{n}") for n in (1, 2)]
    for worker in workers:
        worker.start()
    while True:  # Poll until both consumers are waiting.
        with changed:
            if waiting == 2:  # Both consumers released the lock inside wait().
                items.append("job")
                changed.notify_all()
                break
        time.sleep(0.01)
    for worker in workers:
        worker.join()
    return sorted(outcomes)

print("if:   ", run(False))
print("while:", run(True))
