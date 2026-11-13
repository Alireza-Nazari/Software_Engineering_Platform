import asyncio

async def main() -> None:
    loop = asyncio.get_running_loop()
    finished: asyncio.Future[None] = loop.create_future()
    loop.call_soon(print, "callback")
    loop.call_soon(finished.set_result, None)
    print("current code")
    await finished
    print("resumed")

if __name__ == "__main__":
    asyncio.run(main())
