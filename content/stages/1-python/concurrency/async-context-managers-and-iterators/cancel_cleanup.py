import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

@asynccontextmanager
async def lease(events: list[str]) -> AsyncIterator[None]:
    events.append("open")
    try:
        yield
    finally:
        await asyncio.sleep(0)
        events.append("close")

async def worker(events: list[str], entered: asyncio.Event) -> None:
    async with lease(events):
        entered.set()
        await asyncio.Event().wait()

async def main() -> None:
    events: list[str] = []
    entered = asyncio.Event()
    task = asyncio.create_task(worker(events, entered))
    await entered.wait()
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        events.append("cancelled")
    print(events)

asyncio.run(main())
