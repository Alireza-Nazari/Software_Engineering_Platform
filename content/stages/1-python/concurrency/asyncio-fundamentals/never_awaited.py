import asyncio

async def save() -> None:
    print("saved")

async def main() -> None:
    save()  # BUG: creates a coroutine object, never awaits it.
    print("main done")

asyncio.run(main())
