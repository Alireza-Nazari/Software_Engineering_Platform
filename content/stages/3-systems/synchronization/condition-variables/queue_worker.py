from queue import Queue, ShutDown
from threading import Thread

jobs: Queue[str] = Queue(maxsize=2)
finished: list[str] = []

def consume() -> None:
    while True:
        try:
            job = jobs.get()
        except ShutDown:
            return
        try:
            finished.append(job.upper())
        finally:
            jobs.task_done()

worker = Thread(target=consume)
worker.start()
for job in ("draft", "review", "publish"):
    jobs.put(job)
jobs.shutdown()  # Default: allow already accepted jobs to drain.
jobs.join()
worker.join()
print(finished)
