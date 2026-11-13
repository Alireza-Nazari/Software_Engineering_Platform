from threading import Lock, Thread

counter = 0
guard = Lock()

def increment() -> None:
    global counter
    with guard:
        observed = counter
        counter = observed + 1

workers = [Thread(target=increment) for _ in range(2)]
for worker in workers:
    worker.start()
for worker in workers:
    worker.join()

print("expected:", 2)
print("actual:", counter)
assert counter == 2
