import asyncio
import time


async def ticks_during_wait(cooperative: bool) -> int:
    ticks = 0
    stop = False

    async def ticker() -> None:
        # Stands in for every other request on the loop: it needs a turn every 1 ms.
        nonlocal ticks
        while not stop:
            ticks += 1
            await asyncio.sleep(0.001)

    task = asyncio.create_task(ticker())
    await asyncio.sleep(0)  # Let the ticker take its first turn.
    before = ticks
    if cooperative:
        await asyncio.sleep(0.02)  # Waits without holding the loop.
    else:
        time.sleep(0.02)  # Deliberate bug: holds the loop thread for 20 ms.
    during = ticks - before
    stop = True
    await task
    return during


for label, cooperative in (("blocking", False), ("yielding", True)):
    during = asyncio.run(ticks_during_wait(cooperative))
    print(f"{label}: other task ran during the 20 ms wait: {during >= 5}")
