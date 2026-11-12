import asyncio
import time


async def ticker(marks: list[int], stop: asyncio.Event) -> None:
    while not stop.is_set():
        marks.append(1)  # One mark per turn that the ticker gets.
        await asyncio.sleep(0)


async def count_ticks(wait: str) -> int:
    marks: list[int] = []
    stop = asyncio.Event()
    ticking = asyncio.create_task(ticker(marks, stop))
    await asyncio.sleep(0)  # Let the ticker start before the wait begins.
    start = len(marks)
    if wait == "blocking":
        time.sleep(0.05)  # Holds the whole event loop, like Client.get would.
    else:
        await asyncio.sleep(0.05)  # Yields, like AsyncClient.get would.
    ticks = len(marks) - start
    stop.set()
    await ticking
    return ticks


async def main() -> None:
    blocked = await count_ticks("blocking")
    print("ticks during blocking wait:", blocked)
    cooperative = await count_ticks("cooperative")
    print("ticks during cooperative wait > 0:", cooperative > 0)


if __name__ == "__main__":
    asyncio.run(main())
