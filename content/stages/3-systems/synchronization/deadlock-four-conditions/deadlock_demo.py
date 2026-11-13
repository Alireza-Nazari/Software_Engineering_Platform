import faulthandler
from threading import Barrier, Lock, Thread

left, right = Lock(), Lock()
ready = Barrier(2)


def worker(first: Lock, second: Lock) -> None:
    with first:
        ready.wait()
        with second:
            pass


threads = [
    Thread(target=worker, args=(left, right), daemon=True),
    Thread(target=worker, args=(right, left), daemon=True),
]
faulthandler.dump_traceback_later(1, exit=True)
for t in threads:
    t.start()
for t in threads:
    t.join()
