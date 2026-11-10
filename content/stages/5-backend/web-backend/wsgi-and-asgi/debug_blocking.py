import asyncio
import time


async def handle(blocking: bool, events: list[str]) -> None:
    events.append("handler: start")
    if blocking:
        time.sleep(0.01)  # Deliberate bug: this thread cannot run another task.
    else:
        await asyncio.sleep(0)  # A scheduling checkpoint, not a speed benchmark.
    events.append("handler: end")


async def probe(events: list[str]) -> None:
    events.append("probe: ran")


async def trial(blocking: bool) -> None:
    events: list[str] = []
    await asyncio.gather(handle(blocking, events), probe(events))
    print(" -> ".join(events))


async def main() -> None:
    await trial(True)
    await trial(False)


if __name__ == "__main__":
    asyncio.run(main())
