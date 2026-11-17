import faulthandler
import threading
from threading import Condition, Thread

changed = Condition()
items: list[str] = []

def consume() -> None:
    with changed:
        while not items:
            changed.wait()  # Nobody ever adds a job or notifies.

worker = Thread(target=consume, name="consumer")
worker.start()
faulthandler.dump_traceback_later(1, exit=True)  # Dump every thread's stack, then exit.
print("threads:", [t.name for t in threading.enumerate()], flush=True)
worker.join()
