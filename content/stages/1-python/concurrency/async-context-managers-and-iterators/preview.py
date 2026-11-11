import asyncio
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import aclosing, asynccontextmanager

@asynccontextmanager
async def open_feed() -> AsyncIterator[str]:
    await asyncio.sleep(0)
    print("open feed")
    try:
        yield "feed-1"
    finally:
        await asyncio.sleep(0)
        print("close feed")

async def records() -> AsyncGenerator[int, None]:
    async with open_feed() as feed:
        for number in (10, 20, 30):
            await asyncio.sleep(0)
            print("read", feed, number)
            yield number

async def main() -> None:
    async with aclosing(records()) as stream:
        async for item in stream:
            print("preview", item)
            break
        print("left loop")
    print("preview complete")

asyncio.run(main())
