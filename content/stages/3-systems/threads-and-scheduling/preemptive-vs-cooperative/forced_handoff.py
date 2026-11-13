import asyncio
import threading
import time


def busy(seconds: float) -> None:
    end = time.perf_counter() + seconds
    while time.perf_counter() < end:
        pass  # Never yields voluntarily.


def thread_ticks() -> int:
    ticks = 0
    stop = threading.Event()

    def ticker() -> None:
        nonlocal ticks
        while not stop.is_set():
            ticks += 1
            time.sleep(0.01)

    worker = threading.Thread(target=ticker)
    worker.start()
    time.sleep(0.05)  # Let the ticker start.
    before = ticks
    busy(0.3)  # The main thread never yields on purpose.
    during = ticks - before
    stop.set()
    worker.join()
    return during


async def task_ticks() -> int:
    ticks = 0

    async def ticker() -> None:
        nonlocal ticks
        while True:
            ticks += 1
            await asyncio.sleep(0.01)

    task = asyncio.create_task(ticker())
    await asyncio.sleep(0.05)
    before = ticks
    busy(0.3)  # The coroutine never suspends.
    during = ticks - before
    task.cancel()
    return during


if __name__ == "__main__":
    print("thread ticker ran during busy loop:", thread_ticks() > 5)
    print("task ticker ran during busy loop:  ", asyncio.run(task_ticks()) > 0)
