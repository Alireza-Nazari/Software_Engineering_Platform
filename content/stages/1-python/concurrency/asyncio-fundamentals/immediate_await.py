import asyncio

async def immediate() -> int:
    return 7

async def observe(events: list[str]) -> None:
    events.append("observer")

async def main() -> None:
    events: list[str] = []
    observer = asyncio.create_task(observe(events))
    events.append("before")
    value = await immediate()
    events.append("after")
    await observer
    print(value, events)

asyncio.run(main())
