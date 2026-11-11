import faulthandler
import threading
from queue import Queue

faulthandler.dump_traceback_later(1, exit=True)  # After 1 s: print every stack, then exit.

work: Queue[str | None] = Queue()


def consume() -> None:
    while True:
        item = work.get()
        if item is None:
            return  # Bug: the stop message is never acknowledged.
        work.task_done()


worker = threading.Thread(target=consume, name="consumer-0")
worker.start()
work.put("job")
work.put(None)
worker.join()  # The worker did exit, so this returns.
print("live threads:", [t.name for t in threading.enumerate()], flush=True)
print("unfinished:", work.unfinished_tasks, flush=True)
work.join()  # Hangs: the count never reaches zero.
print("never reached")
