from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager

from fastapi import FastAPI
from fastapi.testclient import TestClient

events: list[str] = []


class Client:
    async def aclose(self) -> None:
        events.append("client:closed")


async def load_catalog() -> None:
    events.append("catalog:failed")
    raise RuntimeError("catalog file missing")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with AsyncExitStack() as stack:
        client = Client()
        stack.push_async_callback(client.aclose)  # protect it immediately
        events.append("client:open")
        await load_catalog()  # raises before yield
        yield


app = FastAPI(lifespan=lifespan)


@app.get("/ping")
async def ping() -> dict[str, str]:
    events.append("request:served")
    return {"pong": "ok"}


if __name__ == "__main__":
    try:
        with TestClient(app) as client:
            client.get("/ping")
    except RuntimeError as error:
        print("startup failed:", error)
    print(events)
