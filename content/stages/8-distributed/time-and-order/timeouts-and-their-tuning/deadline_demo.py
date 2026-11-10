import asyncio


async def dependency() -> None:
    try:
        await asyncio.Event().wait()
    finally:
        print("dependency: cleanup")


async def main() -> None:
    loop = asyncio.get_running_loop()
    deadline = loop.time() + 0.01
    try:
        async with asyncio.timeout_at(deadline):
            await dependency()
    except TimeoutError:
        print("caller: outcome unknown")


if __name__ == "__main__":
    asyncio.run(main())
