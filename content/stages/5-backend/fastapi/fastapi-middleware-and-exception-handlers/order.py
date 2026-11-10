from fastapi import FastAPI, Request, Response
from fastapi.testclient import TestClient
from starlette.middleware.base import RequestResponseEndpoint

app = FastAPI()


@app.middleware("http")
async def inner(request: Request, call_next: RequestResponseEndpoint) -> Response:
    request.state.events.append("inner in")
    response = await call_next(request)
    request.state.events.append("inner out")
    return response


@app.middleware("http")
async def outer(request: Request, call_next: RequestResponseEndpoint) -> Response:
    request.state.events = ["outer in"]
    response = await call_next(request)
    request.state.events.append("outer out")
    response.headers["X-Trace"] = " | ".join(request.state.events)
    return response


@app.get("/ping")
async def ping(request: Request) -> dict[str, bool]:
    request.state.events.append("route")
    return {"ok": True}


if __name__ == "__main__":
    with TestClient(app) as client:
        response = client.get("/ping")
        print(response.status_code)
        print(response.headers["X-Trace"])
