import asyncio
import time


async def trace(cooperative: bool) -> list[str]:
    events: list[str] = []

    async def slow() -> None:
        events.append("slow:start")
        if cooperative:
            await asyncio.sleep(0)  # Explicitly yield to the ready task.
        else:
            time.sleep(0.01)  # Deliberate bug: blocks this event-loop thread.
        events.append("slow:end")

    async def quick() -> None:
        events.append("quick")

    await asyncio.gather(slow(), quick())
    return events


print("blocking:", asyncio.run(trace(False)))
print("yielding:", asyncio.run(trace(True)))
