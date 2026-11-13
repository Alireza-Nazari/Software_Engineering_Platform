import asyncio
import time


async def trace_wait(cooperative: bool) -> list[str]:
    trace = ["start"]
    asyncio.get_running_loop().call_soon(trace.append, "heartbeat")
    if cooperative:
        await asyncio.sleep(0)
    else:
        time.sleep(0.01)  # Intentional bug: the loop thread cannot proceed.
    trace.append("after wait")
    await asyncio.sleep(0)
    return trace


async def main() -> None:
    print("blocking:", await trace_wait(False))
    print("yielding:", await trace_wait(True))


if __name__ == "__main__":
    asyncio.run(main())
