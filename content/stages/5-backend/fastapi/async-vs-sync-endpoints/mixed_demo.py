import asyncio
from threading import get_ident

from anyio import CapacityLimiter, to_thread
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient


def legacy_quote(item: str) -> tuple[int, int]:
    # Replace this stand-in with a blocking vendor SDK call.
    return {"book": 2500}[item], get_ident()


async def label_for(item: str) -> str:
    await asyncio.sleep(0)
    return item.upper()


def make_app(loop_thread: int, limiter: CapacityLimiter) -> FastAPI:
    app = FastAPI()

    @app.get("/quote")
    async def quote() -> dict[str, str | int | bool]:
        label = await label_for("book")
        cents, worker_thread = await to_thread.run_sync(
            legacy_quote, "book", limiter=limiter
        )
        return {"label": label, "cents": cents,
                "offloaded": worker_thread != loop_thread}

    return app


async def main() -> None:
    app = make_app(get_ident(), CapacityLimiter(2))
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://lesson"
    ) as client:
        response = await client.get("/quote")
        print(response.status_code, response.json())


if __name__ == "__main__":
    asyncio.run(main())
