"""An in-memory Taskiq example; no external services required."""

import asyncio

from taskiq import InMemoryBroker

broker = InMemoryBroker()


@broker.task
async def total(prices: list[int]) -> int:
    return sum(prices)


async def main() -> None:
    await broker.startup()
    try:
        job = await total.kiq([4, 8])
        print("submitted")
        result = await job.wait_result(timeout=5)
        result.raise_for_error()
        print("total:", result.return_value)
    finally:
        await broker.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
