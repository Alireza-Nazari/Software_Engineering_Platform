import asyncio

async def main() -> None:
    loop = asyncio.get_running_loop()
    reply: asyncio.Future[str] = loop.create_future()

    def deliver() -> None:
        print("deliver: before result")
        reply.set_result("book")
        print("deliver: after result")

    loop.call_soon(deliver)
    print("main: waiting")
    result = await reply
    print("main:", result)

if __name__ == "__main__":
    asyncio.run(main())
