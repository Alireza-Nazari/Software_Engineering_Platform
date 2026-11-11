import asyncio
from time import sleep


async def trace(cooperative: bool) -> list[str]:
    events: list[str] = []

    async def job(name: str) -> None:
        events.append(f"start {name}")
        if cooperative:
            await asyncio.sleep(0)
        else:
            sleep(0.01)  # Deliberate bug: blocks the event-loop thread.
        events.append(f"end {name}")

    await asyncio.gather(job("A"), job("B"))
    return events


async def main() -> None:
    print("blocking:", await trace(False))
    print("yielding:", await trace(True))


if __name__ == "__main__":
    asyncio.run(main())
