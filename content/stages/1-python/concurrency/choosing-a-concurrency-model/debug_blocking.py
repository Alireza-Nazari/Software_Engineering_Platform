import asyncio
from time import perf_counter, sleep


async def trace(mode: str) -> list[str]:
    events: list[str] = []

    async def job(name: str, seconds: float) -> None:
        events.append(f"start {name}")
        if mode == "blocking":
            sleep(seconds)  # Deliberate bug: blocks the event-loop thread.
        elif mode == "thread":
            await asyncio.to_thread(sleep, seconds)  # Repair: wait in a worker thread.
        else:
            await asyncio.sleep(seconds)  # Repair: an awaitable wait.
        events.append(f"end {name}")

    await asyncio.gather(job("A", 0.2), job("B", 0.1))
    return events


async def main() -> None:
    for mode in ["blocking", "thread", "awaitable"]:
        start = perf_counter()
        events = await trace(mode)
        print(f"{mode:9}", events, f"{perf_counter() - start:.1f} s")


if __name__ == "__main__":
    asyncio.run(main())
