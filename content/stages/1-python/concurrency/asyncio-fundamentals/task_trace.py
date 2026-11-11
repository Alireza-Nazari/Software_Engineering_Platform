import asyncio

async def worker(name: str) -> str:
    print(name, "start")
    await asyncio.sleep(0)
    print(name, "end")
    return name

async def main() -> None:
    a = asyncio.create_task(worker("A"))
    b = asyncio.create_task(worker("B"))
    print("scheduled")
    print("results:", await a, await b)

asyncio.run(main())
