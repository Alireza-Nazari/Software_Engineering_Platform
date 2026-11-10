import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

Message = dict[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]


async def app(scope: Message, receive: Receive, send: Send) -> None:
    if scope["type"] != "http":
        raise ValueError("This example supports HTTP only")
    body = f"Hello, {scope['path']}!\n".encode("utf-8")
    await send({
        "type": "http.response.start",
        "status": 200,
        "headers": [
            [b"content-type", b"text/plain; charset=utf-8"],
            [b"content-length", str(len(body)).encode("ascii")],
        ],
    })
    await send({"type": "http.response.body", "body": body})


async def main() -> None:
    scope: Message = {
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.5"},
        "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/hello", "raw_path": b"/hello", "query_string": b"",
        "root_path": "", "headers": [],
    }
    sent: list[Message] = []

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: Message) -> None:
        sent.append(message)

    await app(scope, receive, send)
    print(sent[0]["type"], sent[0]["status"])
    print(sent[1]["type"], sent[1].get("more_body", False))
    print(sent[1]["body"].decode("utf-8"), end="")


if __name__ == "__main__":
    asyncio.run(main())
