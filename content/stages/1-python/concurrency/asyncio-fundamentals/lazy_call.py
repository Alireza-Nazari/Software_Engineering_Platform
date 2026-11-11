import asyncio

async def answer(events: list[str]) -> int:
    events.append("body ran")
    return 42

async def main() -> None:
    events: list[str] = []
    pending = answer(events)
    print("after call:", events)
    value = await pending
    print("after await:", events, value)

asyncio.run(main())
