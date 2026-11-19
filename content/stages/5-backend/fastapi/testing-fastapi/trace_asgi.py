from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.types import Message, Receive, Scope, Send

app = FastAPI()


@app.get("/menu")
def menu() -> dict[str, str]:
    return {"special": "soup"}


async def traced_app(scope: Scope, receive: Receive, send: Send) -> None:
    if scope["type"] != "http":
        await app(scope, receive, send)
        return

    print("scope:", scope["type"], scope["method"], scope["path"])

    async def traced_send(message: Message) -> None:
        if message["type"] == "http.response.start":
            print("start:", message["status"])
        elif message["type"] == "http.response.body":
            print("body:", message["body"])
        await send(message)

    await app(scope, receive, traced_send)


with TestClient(traced_app) as client:
    response = client.get("/menu")
    assert response.status_code == 200
    assert response.json() == {"special": "soup"}
    print("decoded:", response.json())
