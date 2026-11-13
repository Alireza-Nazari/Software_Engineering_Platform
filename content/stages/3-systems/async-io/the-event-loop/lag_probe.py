import asyncio
import time

async def main() -> None:
    loop = asyncio.get_running_loop()
    lag: asyncio.Future[float] = loop.create_future()
    expected = loop.time() + 0.05

    def probe() -> None:
        lag.set_result(loop.time() - expected)

    loop.call_later(0.05, probe)
    time.sleep(0.2)  # Deliberate bug: the timer is due but cannot run.
    print(f"lag: {await lag:.2f} seconds")

if __name__ == "__main__":
    asyncio.run(main())
