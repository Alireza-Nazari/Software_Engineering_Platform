import asyncio
from time import sleep


def legacy_read(report_id: int) -> str:
    sleep(0.01)  # Simulates an existing blocking client, without a network.
    return f"report-{report_id}"


async def main() -> None:
    slots = asyncio.Semaphore(2)

    async def load(report_id: int) -> str:
        async with slots:
            return await asyncio.to_thread(legacy_read, report_id)

    reports = await asyncio.gather(*(load(i) for i in range(4)))
    print(reports)


if __name__ == "__main__":
    asyncio.run(main())
