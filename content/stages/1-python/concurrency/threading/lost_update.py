from threading import Barrier, Lock, Thread


def broken_total() -> int:
    total = [0]
    both_read = Barrier(2)

    def increment() -> None:
        old = total[0]
        both_read.wait()  # Both workers must read zero before either stores.
        total[0] = old + 1

    workers = [Thread(target=increment) for _ in range(2)]
    for worker in workers:
        worker.start()
    for worker in workers:
        worker.join()
    return total[0]


def locked_total() -> int:
    total = [0]
    lock = Lock()

    def increment() -> None:
        with lock:
            old = total[0]
            total[0] = old + 1

    workers = [Thread(target=increment) for _ in range(2)]
    for worker in workers:
        worker.start()
    for worker in workers:
        worker.join()
    return total[0]


print("unprotected:", broken_total())
print("protected:", locked_total())
