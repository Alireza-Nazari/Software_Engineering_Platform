from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import cast

import httpx
from fastapi import BackgroundTasks, FastAPI, Request
from fastapi.testclient import TestClient

events: list[str] = []


def gateway(request: httpx.Request) -> httpx.Response:
    events.append(f"gateway:{request.url.path}")
    return httpx.Response(204)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    async with httpx.AsyncClient(
        base_url="https://notice.invalid",
        transport=httpx.MockTransport(gateway),
        timeout=2.0,
    ) as outbound:
        app.state.outbound = outbound
        events.append("startup")
        yield
    events.append("shutdown")


app = FastAPI(lifespan=lifespan)


async def deliver(outbound: httpx.AsyncClient, notice_id: int) -> None:
    try:
        response = await outbound.post(f"/notices/{notice_id}")
        response.raise_for_status()
    except httpx.HTTPError:
        events.append(f"failed:{notice_id}")
    else:
        events.append(f"delivered:{notice_id}")


@app.post("/notices/{notice_id}", status_code=202)
async def schedule_notice(
    notice_id: int, request: Request, background_tasks: BackgroundTasks
) -> dict[str, str]:
    outbound = cast(httpx.AsyncClient, request.app.state.outbound)
    background_tasks.add_task(deliver, outbound, notice_id)
    return {"status": "scheduled"}


if __name__ == "__main__":
    with TestClient(app) as client:
        response = client.post("/notices/7")
        print(response.status_code, response.json())
        print("inside", events)
    print("after", events)
    print("client closed", app.state.outbound.is_closed)
