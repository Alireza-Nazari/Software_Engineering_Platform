import asyncio
import time


async def work(batch_size: int, events: list[str]) -> None:
    for item in range(1, 7):
        events.append(str(item))
        if item % batch_size == 0:
            await asyncio.sleep(0)
    events.append("done")


async def work_with_time_sleep(batch_size: int, events: list[str]) -> None:
    for item in range(1, 7):
        events.append(str(item))
        if item % batch_size == 0:
            time.sleep(0)  # Looks like a pause, but never returns to the loop.
    events.append("done")


async def observe(batch_size: int) -> list[str]:
    events: list[str] = []
    asyncio.get_running_loop().call_soon(events.append, "observer")
    await work(batch_size, events)
    return events


async def observe_time_sleep() -> list[str]:
    events: list[str] = []
    asyncio.get_running_loop().call_soon(events.append, "observer")
    await work_with_time_sleep(2, events)
    return events


async def main() -> None:
    for size in (6, 2):
        events = await observe(size)
        print(f"batch {size}:", " ".join(events))
    print("time.sleep, batch 2:", " ".join(await observe_time_sleep()))


if __name__ == "__main__":
    asyncio.run(main())
