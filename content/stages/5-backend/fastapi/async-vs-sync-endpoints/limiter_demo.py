import asyncio
import threading

from anyio import CapacityLimiter, to_thread


async def main() -> None:
    loop = asyncio.get_running_loop()
    release = threading.Event()
    started = [asyncio.Event() for _ in range(3)]
    limiter = CapacityLimiter(2)

    def blocking_job(number: int) -> int:
        loop.call_soon_threadsafe(started[number].set)
        if not release.wait(timeout=5):
            raise TimeoutError("Demo did not release the workers")
        return number

    tasks = [
        asyncio.create_task(
            to_thread.run_sync(blocking_job, i, limiter=limiter)
        )
        for i in range(2)
    ]
    try:
        async with asyncio.timeout(5):
            await asyncio.gather(started[0].wait(), started[1].wait())
            tasks.append(asyncio.create_task(
                to_thread.run_sync(blocking_job, 2, limiter=limiter)
            ))
            while limiter.statistics().tasks_waiting != 1:
                await asyncio.sleep(0)
        print("borrowed:", limiter.borrowed_tokens)
        print("waiting:", limiter.statistics().tasks_waiting)
        print("third started:", started[2].is_set())
    finally:
        release.set()
        results = await asyncio.gather(*tasks)
    print("results:", results)
    print("borrowed after:", limiter.borrowed_tokens)


if __name__ == "__main__":
    asyncio.run(main())
