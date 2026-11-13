from threading import Barrier, Lock, Thread

counter = 0
both_read = Barrier(2)

def increment() -> None:
    global counter
    guard = Lock()  # Each worker creates its own lock.
    with guard:
        observed = counter
        both_read.wait()
        counter = observed + 1

workers = [Thread(target=increment) for _ in range(2)]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print("expected:", 2)
print("actual:", counter)
assert counter == 1
