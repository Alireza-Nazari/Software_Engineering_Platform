import asyncio

async def add_one(counter: list[int]) -> None:
    previous = counter[0]
    await asyncio.sleep(0)
    counter[0] = previous + 1

async def main() -> None:
    counter = [0]
    first = asyncio.create_task(add_one(counter))
    second = asyncio.create_task(add_one(counter))
    await first
    await second
    print("expected 2, got", counter[0])

asyncio.run(main())
