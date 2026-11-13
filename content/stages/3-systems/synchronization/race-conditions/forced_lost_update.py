"""Force a lost update despite locking each individual counter access."""

from threading import Barrier, Lock, Thread

counter = 0
guard = Lock()
both_read = Barrier(2)


def increment() -> None:
    global counter
    with guard:
        observed = counter
    both_read.wait()
    with guard:
        counter = observed + 1


workers = [Thread(target=increment) for _ in range(2)]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print("expected:", 2)
print("actual:", counter)
assert counter == 1
