import asyncio
import time

async def main() -> None:
    loop = asyncio.get_running_loop()
    loop.slow_callback_duration = 0.01
    time.sleep(0.05)  # Longer than 0.01 s, shorter than the default 0.1 s.

if __name__ == "__main__":
    asyncio.run(main(), debug=True)
