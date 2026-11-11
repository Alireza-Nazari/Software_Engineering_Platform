import asyncio


async def main() -> None:
    waiting = asyncio.Event()
    ready = asyncio.Event()

    async def request_a() -> None:
        print("A: waiting for input")
        waiting.set()
        await ready.wait()
        print("A: resumed")

    async def request_b() -> None:
        await waiting.wait()
        print("B: handled while A waits")
        ready.set()

    await asyncio.gather(request_a(), request_b())


if __name__ == "__main__":
    asyncio.run(main())
