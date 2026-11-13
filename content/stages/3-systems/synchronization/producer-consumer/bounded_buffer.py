from collections import deque
from threading import Condition, Lock, Thread


class BoundedBuffer:
    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self.items: deque[int] = deque()
        mutex = Lock()
        self.not_empty = Condition(mutex)
        self.not_full = Condition(mutex)

    def put(self, item: int) -> None:
        with self.not_full:
            while len(self.items) == self.capacity:
                self.not_full.wait()
            self.items.append(item)
            self.not_empty.notify()

    def get(self) -> int:
        with self.not_empty:
            while not self.items:
                self.not_empty.wait()
            item = self.items.popleft()
            self.not_full.notify()
            return item


def main() -> None:
    buffer = BoundedBuffer(2)
    received: list[int] = []

    def consume() -> None:
        for _ in range(4):
            item = buffer.get()
            received.append(item * item)

    worker = Thread(target=consume)
    worker.start()
    for item in (1, 2, 3, 4):
        buffer.put(item)
    worker.join()
    print(received)


if __name__ == "__main__":
    main()
