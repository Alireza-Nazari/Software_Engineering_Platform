import asyncio

async def convert(record: str) -> str:
    await asyncio.sleep(0)
    if record == "bad":
        raise ValueError("invalid record")
    return record.upper()

async def main() -> None:
    queue: asyncio.Queue[str | None] = asyncio.Queue(maxsize=2)
    sem = asyncio.Semaphore(2)
    results: list[str] = []
    failures: list[str] = []
    worker_count = 3

    async def worker() -> None:
        while True:
            record = await queue.get()
            try:
                if record is None:
                    return
                try:
                    async with asyncio.timeout(5):
                        async with sem:
                            result = await convert(record)
                    results.append(result)
                except (ValueError, TimeoutError):
                    failures.append(record)
            finally:
                queue.task_done()

    async with asyncio.TaskGroup() as group:
        for number in range(worker_count):
            group.create_task(worker(), name=f"import-{number}")
        for record in ["lamp", "bad", "radio", "clock"]:
            await queue.put(record)
        for _ in range(worker_count):
            await queue.put(None)
        await queue.join()

    print("results:", sorted(results))
    print("failed:", sorted(failures))
    print("workers finished")

asyncio.run(main())
