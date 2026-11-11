import asyncio
import time

async def slow() -> None:
    time.sleep(0.2)  # BUG: blocks the event-loop thread.

async def main() -> None:
    await asyncio.create_task(slow())

asyncio.run(main())
