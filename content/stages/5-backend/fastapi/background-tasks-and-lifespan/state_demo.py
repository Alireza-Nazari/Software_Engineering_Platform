from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import TypedDict

import httpx
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient


class State(TypedDict):
    outbound: httpx.AsyncClient


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[State]:
    async with httpx.AsyncClient(base_url="https://notice.invalid") as outbound:
        yield {"outbound": outbound}  # becomes request.state.outbound


app = FastAPI(lifespan=lifespan)


@app.get("/client")
async def client_info(request: Request) -> dict[str, str]:
    outbound: httpx.AsyncClient = request.state.outbound  # no cast needed
    return {"base_url": str(outbound.base_url)}


if __name__ == "__main__":
    with TestClient(app) as client:
        print(client.get("/client").json())
