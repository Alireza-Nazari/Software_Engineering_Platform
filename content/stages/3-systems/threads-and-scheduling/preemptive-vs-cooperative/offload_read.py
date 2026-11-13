import asyncio
import time


def slow_read() -> str:
    time.sleep(0.2)  # Stands in for a read that waits on storage.
    return "document text"


async def ticker(ticks: list[float]) -> None:
    while True:
        ticks.append(time.perf_counter())
        await asyncio.sleep(0.01)


async def measure(offload: bool) -> None:
    ticks: list[float] = []
    task = asyncio.create_task(ticker(ticks))
    await asyncio.sleep(0.05)  # Let the ticker settle into its rhythm.
    if offload:
        await asyncio.to_thread(slow_read)
    else:
        slow_read()  # Blocks the loop's own thread.
    await asyncio.sleep(0.05)
    task.cancel()
    worst_gap = max(b - a for a, b in zip(ticks, ticks[1:]))
    label = "to_thread" if offload else "direct   "
    print(f"{label} worst gap between ticks above 150 ms: {worst_gap > 0.15}")


async def main() -> None:
    await measure(offload=False)
    await measure(offload=True)


if __name__ == "__main__":
    asyncio.run(main())
