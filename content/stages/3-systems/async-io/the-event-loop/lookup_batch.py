import asyncio

async def lookup(name: str) -> str:
    await asyncio.sleep(0)
    return name.upper()

async def main() -> None:
    names = ["catalog", "stock", "price"]
    async with asyncio.TaskGroup() as group:
        tasks = [group.create_task(lookup(name)) for name in names]
    print([task.result() for task in tasks])

if __name__ == "__main__":
    asyncio.run(main())
