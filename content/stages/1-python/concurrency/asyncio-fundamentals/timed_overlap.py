import asyncio
import time

async def wait_for(name: str, seconds: float) -> str:
    await asyncio.sleep(seconds)
    return name

async def sequential() -> None:
    start = time.perf_counter()
    await wait_for("tea", 0.2)
    await wait_for("toast", 0.3)
    print(f"sequential: {time.perf_counter() - start:.1f} s")

async def overlapped() -> None:
    start = time.perf_counter()
    tea = asyncio.create_task(wait_for("tea", 0.2))
    toast = asyncio.create_task(wait_for("toast", 0.3))
    await tea
    await toast
    print(f"tasks: {time.perf_counter() - start:.1f} s")

async def main() -> None:
    await sequential()
    await overlapped()

asyncio.run(main())
