import asyncio
from threading import get_ident
from typing import Annotated

from fastapi import Depends, FastAPI
from httpx import ASGITransport, AsyncClient


def helper() -> int:
    return get_ident()


async def async_helper() -> int:
    return get_ident()


def make_app(loop_thread: int) -> FastAPI:
    app = FastAPI()

    @app.get("/async")
    async def async_route() -> dict[str, bool]:
        return {"on_loop": get_ident() == loop_thread,
                "helper_on_loop": helper() == loop_thread}

    @app.get("/sync")
    def sync_route() -> dict[str, bool]:
        return {"on_loop": get_ident() == loop_thread,
                "helper_on_loop": helper() == loop_thread}

    @app.get("/dependency")
    async def dependency_route(
        thread: Annotated[int, Depends(helper)],
    ) -> dict[str, bool]:
        return {"on_loop": get_ident() == loop_thread,
                "dependency_on_loop": thread == loop_thread}

    @app.get("/async-dependency")
    def sync_dependency_route(
        thread: Annotated[int, Depends(async_helper)],
    ) -> dict[str, bool]:
        return {"on_loop": get_ident() == loop_thread,
                "dependency_on_loop": thread == loop_thread}

    return app


async def main() -> None:
    app = make_app(get_ident())
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://lesson"
    ) as client:
        for path in ("/async", "/sync", "/dependency", "/async-dependency"):
            response = await client.get(path)
            print(path, response.status_code, response.json())


if __name__ == "__main__":
    asyncio.run(main())
