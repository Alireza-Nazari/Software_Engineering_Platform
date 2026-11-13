import heapq
import os
import selectors
import time
from collections import deque
from collections.abc import Callable
from itertools import count

Callback = Callable[[], None]

def main() -> None:
    ready: deque[Callback] = deque()
    timers: list[tuple[float, int, Callback]] = []
    sequence = count()
    read_fd, write_fd = os.pipe()
    try:
        os.set_blocking(read_fd, False)
        os.set_blocking(write_fd, False)
        with selectors.DefaultSelector() as selector:
            readers: dict[int, Callback] = {}

            def write_byte() -> None:
                os.write(write_fd, b"x")
                print("timer: wrote x")

            def read_byte() -> None:
                try:
                    data = os.read(read_fd, 1)
                except BlockingIOError:
                    return
                selector.unregister(read_fd)
                del readers[read_fd]
                print("reader:", data.decode("ascii"))

            readers[read_fd] = read_byte
            selector.register(read_fd, selectors.EVENT_READ)
            heapq.heappush(timers, (time.monotonic() + 0.01,
                                   next(sequence), write_byte))
            ready.append(lambda: print("ready: start"))

            while ready or timers or readers:
                timeout: float | None = None
                if ready:
                    timeout = 0.0
                elif timers:
                    timeout = max(0.0, timers[0][0] - time.monotonic())

                for key, _mask in selector.select(timeout):
                    ready.append(readers[key.fd])
                now = time.monotonic()
                while timers and timers[0][0] <= now:
                    _deadline, _number, callback = heapq.heappop(timers)
                    ready.append(callback)

                batch_size = len(ready)
                for _ in range(batch_size):
                    ready.popleft()()
    finally:
        os.close(read_fd)
        os.close(write_fd)

if __name__ == "__main__":
    main()
