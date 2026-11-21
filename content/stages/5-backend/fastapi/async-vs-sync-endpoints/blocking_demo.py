import asyncio
import time

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient


async def probe(blocking: bool) -> None:
    app = FastAPI()
    started = asyncio.Event()
    release = asyncio.Event()
    trace: list[str] = []

    @app.get("/work")
    async def work() -> dict[str, bool]:
        trace.append("work:start")
        started.set()
        if blocking:
            time.sleep(0.02)  # Deliberate bug: blocks the event-loop thread.
        else:
            await release.wait()  # Controlled stand-in for async I/O.
        trace.append("work:end")
        return {"ok": True}

    @app.get("/ping")
    async def ping() -> dict[str, bool]:
        trace.append("ping")
        return {"ok": True}

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://lesson"
    ) as client:
        pending = asyncio.create_task(client.get("/work"))
        try:
            await started.wait()
            response = await client.get("/ping")
            response.raise_for_status()
        finally:
            release.set()
            result = await pending
            result.raise_for_status()
    print("blocking" if blocking else "cooperative", trace)


async def main() -> None:
    await probe(True)
    await probe(False)


if __name__ == "__main__":
    asyncio.run(main())
