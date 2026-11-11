import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

@asynccontextmanager
async def scanner() -> AsyncIterator[str]:
    await asyncio.sleep(0)
    print("borrow")
    try:
        yield "scanner-1"
    finally:
        await asyncio.sleep(0)
        print("return")

async def main() -> None:
    async with scanner() as device:
        print("use", device)

asyncio.run(main())
