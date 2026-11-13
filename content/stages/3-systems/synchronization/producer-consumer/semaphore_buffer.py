from collections import deque
from threading import Lock, Semaphore, Thread


class SemaphoreBuffer:
    def __init__(self, capacity: int) -> None:
        if capacity <= 0:
            raise ValueError("capacity must be positive")
        self.items: deque[int] = deque()
        self.mutex = Lock()
        self.spaces = Semaphore(capacity)
        self.available = Semaphore(0)

    def put(self, item: int) -> None:
        self.spaces.acquire()
        with self.mutex:
            self.items.append(item)
        self.available.release()

    def get(self) -> int:
        self.available.acquire()
        with self.mutex:
            item = self.items.popleft()
        self.spaces.release()
        return item


def main() -> None:
    buffer = SemaphoreBuffer(1)
    received: list[int] = []

    def consume() -> None:
        for _ in range(3):
            received.append(buffer.get())

    worker = Thread(target=consume)
    worker.start()
    for item in (7, 8, 9):
        buffer.put(item)
    worker.join()
    print(received)


if __name__ == "__main__":
    main()
