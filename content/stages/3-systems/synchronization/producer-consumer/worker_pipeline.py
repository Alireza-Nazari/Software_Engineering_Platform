from queue import Queue, ShutDown
from threading import Lock, Thread


def main() -> None:
    jobs: Queue[int] = Queue(maxsize=2)
    results: list[int] = []
    failures: list[int] = []
    record_lock = Lock()

    def consume() -> None:
        while True:
            try:
                item = jobs.get()
            except ShutDown:
                return
            try:
                if item < 0:
                    raise ValueError("negative record")
                result = item * item
                with record_lock:
                    results.append(result)
            except ValueError:
                with record_lock:
                    failures.append(item)
            finally:
                jobs.task_done()

    workers = [Thread(target=consume) for _ in range(2)]
    for worker in workers:
        worker.start()
    for item in (3, -1, 2, 5):
        jobs.put(item)
    jobs.shutdown()
    jobs.join()
    for worker in workers:
        worker.join()
    print("results:", sorted(results))
    print("failed:", sorted(failures))


if __name__ == "__main__":
    main()
