import asyncio


async def work(batch_size: int, events: list[str]) -> None:
    for item in range(1, 7):
        events.append(str(item))
        if item % batch_size == 0:
            await asyncio.sleep(0)
    events.append("done")


async def observe(batch_size: int) -> list[str]:
    events: list[str] = []
    asyncio.get_running_loop().call_soon(events.append, "observer")
    await work(batch_size, events)
    return events


async def main() -> None:
    for size in (6, 2):
        events = await observe(size)
        print(f"batch {size}:", " ".join(events))


if __name__ == "__main__":
    asyncio.run(main())
