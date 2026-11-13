import asyncio


async def ready_value() -> int:
    return 7


async def main() -> None:
    events: list[str] = []
    loop = asyncio.get_running_loop()
    loop.call_soon(events.append, "observer")
    for _ in range(3):
        await ready_value()  # Completes without suspending this task.
        events.append("work")
    print("before suspension:", " ".join(events))
    await asyncio.sleep(0)
    print("after suspension:", " ".join(events))


if __name__ == "__main__":
    asyncio.run(main())
