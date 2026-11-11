from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from typing import cast

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

events: list[str] = []


@dataclass
class Catalog:
    ready: bool = True

    def close(self) -> None:
        self.ready = False


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    catalog = Catalog()
    app.state.catalog = catalog
    events.append("startup")
    try:
        yield
    finally:
        catalog.close()
        events.append("shutdown")


app = FastAPI(lifespan=lifespan)


@app.get("/ready")
async def ready(request: Request) -> dict[str, bool]:
    catalog = cast(Catalog, request.app.state.catalog)
    return {"ready": catalog.ready}


if __name__ == "__main__":
    print("before", events)
    with TestClient(app) as client:
        print("inside", client.get("/ready").json(), events)
        print("again", client.get("/ready").json(), events)
    print("after", app.state.catalog.ready, events)
