import argparse
import asyncio


async def main() -> None:
    loop = asyncio.get_running_loop()
    print("using uvloop:", type(loop).__module__.startswith("uvloop"))
    trace = ["enter"]
    loop.call_soon(trace.append, "ready")
    await asyncio.sleep(0)
    trace.append("resume")
    print(trace)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("backend", choices=["standard", "uvloop", "factory"])
    backend = parser.parse_args().backend
    if backend == "standard":
        asyncio.run(main())
    else:
        import uvloop

        if backend == "uvloop":
            uvloop.run(main())
        else:
            asyncio.run(main(), loop_factory=uvloop.new_event_loop)
