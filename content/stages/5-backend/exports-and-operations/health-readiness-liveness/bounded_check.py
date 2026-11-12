import asyncio
from collections.abc import Awaitable, Callable


async def unavailable_dependency() -> bool:
    await asyncio.Event().wait()
    return True


async def collect(check: Callable[[], Awaitable[bool]]) -> bool:
    try:
        async with asyncio.timeout(0.2):
            return await check()
    except (TimeoutError, ConnectionError):
        return False


async def main() -> None:
    print("dependency ok:", await collect(unavailable_dependency))


if __name__ == "__main__":
    asyncio.run(main())
