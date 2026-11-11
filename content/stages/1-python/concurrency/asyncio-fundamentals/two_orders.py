import asyncio

async def prepare(item: str) -> str:
    print(item, "started")
    await asyncio.sleep(0)
    print(item, "ready")
    return item

async def main() -> None:
    await prepare("tea")
    await prepare("toast")

asyncio.run(main())
