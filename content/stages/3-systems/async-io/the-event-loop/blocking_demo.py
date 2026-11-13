import asyncio
import time

async def demonstrate(blocking: bool) -> None:
    events: list[str] = []
    loop = asyncio.get_running_loop()
    observed: asyncio.Future[None] = loop.create_future()

    def observer() -> None:
        events.append("observer")
        observed.set_result(None)

    loop.call_soon(observer)
    events.append("start")
    if blocking:
        time.sleep(0.02)  # Deliberate bug: occupies the loop thread.
    else:
        await asyncio.sleep(0)  # Explicitly hand control back.
    events.append("end")
    await observed
    print("blocking" if blocking else "yielding", events)

async def main() -> None:
    await demonstrate(True)
    await demonstrate(False)

if __name__ == "__main__":
    asyncio.run(main())
