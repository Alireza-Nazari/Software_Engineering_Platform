import asyncio

async def main() -> None:
    loop = asyncio.get_running_loop()
    reply: asyncio.Future[str] = loop.create_future()
    reply.set_result("book")
    loop.call_soon(print, "callback")

    print("before await")
    result = await reply
    print("result:", result)
    print("after await")
    await asyncio.sleep(0)
    print("after yield")

if __name__ == "__main__":
    asyncio.run(main())
