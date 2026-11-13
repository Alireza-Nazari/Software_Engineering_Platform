import argparse
import asyncio
import time


async def main() -> None:
    loop = asyncio.get_running_loop()
    print("slow_callback_duration:", loop.slow_callback_duration)
    time.sleep(0.2)  # Intentional bug: holds the loop thread.
    await asyncio.sleep(0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("backend", choices=["standard", "uvloop"])
    if parser.parse_args().backend == "standard":
        asyncio.run(main(), debug=True)
    else:
        import uvloop

        uvloop.run(main(), debug=True)
