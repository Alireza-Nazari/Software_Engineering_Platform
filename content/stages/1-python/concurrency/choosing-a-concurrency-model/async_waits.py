import asyncio


async def read_label(name: str, slots: asyncio.Semaphore) -> str:
    async with slots:
        await asyncio.sleep(0.01)  # Stand-in for an asynchronous I/O call.
        return name.upper()


async def main() -> None:
    slots = asyncio.Semaphore(2)
    names = ["oak", "elm", "ash"]
    results = await asyncio.gather(*(read_label(name, slots) for name in names))
    print(results)


if __name__ == "__main__":
    asyncio.run(main())
