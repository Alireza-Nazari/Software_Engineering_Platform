from queue import Queue
from threading import Thread
from time import sleep


def read_response(job: str) -> int:
    sleep(0.01)  # Offline stand-in for waiting on a remote response.
    return int(job)


def import_batch(jobs: list[str]) -> list[tuple[int, str]]:
    work: Queue[tuple[int, str] | None] = Queue(maxsize=2)
    outcomes: Queue[tuple[int, str]] = Queue()

    def consume() -> None:
        while True:
            item = work.get()
            try:
                if item is None:  # One stop message per consumer.
                    return
                index, job = item
                try:
                    value = read_response(job)
                except ValueError:
                    outcomes.put((index, "invalid integer"))
                else:
                    outcomes.put((index, f"value={value}"))
            finally:
                work.task_done()  # Includes failures and stop messages.

    workers = [Thread(target=consume, name=f"import-{i}") for i in range(2)]
    for worker in workers:
        worker.start()
    for index, job in enumerate(jobs):
        work.put((index, job))
    for _ in workers:
        work.put(None)
    work.join()
    for worker in workers:
        worker.join()
    return sorted(outcomes.get_nowait() for _ in jobs)


if __name__ == "__main__":
    print(import_batch(["10", "bad", "30"]))
