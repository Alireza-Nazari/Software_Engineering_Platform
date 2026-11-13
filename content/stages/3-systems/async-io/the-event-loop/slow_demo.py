import asyncio
import time

async def main() -> None:
    time.sleep(0.2)  # Deliberate bug: blocks the loop thread.

if __name__ == "__main__":
    asyncio.run(main())
