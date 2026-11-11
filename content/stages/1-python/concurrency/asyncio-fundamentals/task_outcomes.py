import asyncio

async def double(value: int) -> int:
    await asyncio.sleep(0)
    return value * 2

async def missing() -> str:
    await asyncio.sleep(0)
    raise LookupError("record missing")

async def main() -> None:
    good = asyncio.create_task(double(6))
    print(await good, await good, good.done())
    bad = asyncio.create_task(missing())
    try:
        await bad
    except LookupError as error:
        print(type(error).__name__, str(error))
    print("failed task is done:", bad.done())

asyncio.run(main())
