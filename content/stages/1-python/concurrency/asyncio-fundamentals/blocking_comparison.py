import asyncio
import time

async def slow(events: list[str], cooperative: bool) -> None:
    events.append("slow start")
    if cooperative:
        await asyncio.sleep(0)
    else:
        time.sleep(0.01)  # BUG: the event-loop thread cannot run its peers.
    events.append("slow end")

async def observer(events: list[str]) -> None:
    events.append("observer")

async def trace(cooperative: bool) -> list[str]:
    events: list[str] = []
    first = asyncio.create_task(slow(events, cooperative))
    second = asyncio.create_task(observer(events))
    await first
    await second
    return events

async def main() -> None:
    print("blocking:", await trace(False))
    print("cooperative:", await trace(True))

asyncio.run(main())
