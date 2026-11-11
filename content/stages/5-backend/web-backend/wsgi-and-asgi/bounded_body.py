import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

Message = dict[str, Any]
Receive = Callable[[], Awaitable[Message]]
Send = Callable[[Message], Awaitable[None]]


class BodyTooLarge(ValueError):
    pass


async def read_body(receive: Receive, limit: int) -> bytes | None:
    body = bytearray()
    while True:
        event = await receive()
        if event["type"] == "http.disconnect":
            return None
        if event["type"] != "http.request":
            raise ValueError("Unexpected event")
        chunk = event.get("body", b"")
        if len(body) + len(chunk) > limit:
            raise BodyTooLarge("Body too large")
        body.extend(chunk)
        if not event.get("more_body", False):
            return bytes(body)


async def app(scope: Message, receive: Receive, send: Send) -> None:
    if scope["type"] != "http":
        raise ValueError("This example supports HTTP only")
    try:
        body = await read_body(receive, limit=8)
    except BodyTooLarge:
        status, response = 413, b"too large\n"
    else:
        if body is None:
            return
        status, response = 200, f"bytes={len(body)}\n".encode("ascii")
    await send({
        "type": "http.response.start", "status": status,
        "headers": [[b"content-type", b"text/plain; charset=utf-8"]],
    })
    await send({"type": "http.response.body", "body": response})


async def trial(label: str, events: list[Message]) -> None:
    incoming = iter(events)
    sent: list[Message] = []

    async def receive() -> Message:
        return next(incoming)

    async def send(message: Message) -> None:
        sent.append(message)

    scope: Message = {
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.5"},
        "http_version": "1.1", "method": "POST", "scheme": "http",
        "path": "/count", "query_string": b"", "headers": [],
    }
    await app(scope, receive, send)
    if sent:
        print(label, sent[0]["status"], sent[1]["body"].decode().strip())
    else:
        print(label, "no response after observed disconnect")


async def main() -> None:
    await trial("split:", [
        {"type": "http.request", "body": b"ab", "more_body": True},
        {"type": "http.request", "body": b"cde"},
    ])
    await trial("oversize:", [{"type": "http.request", "body": b"123456789"}])
    await trial("disconnect:", [{"type": "http.disconnect"}])


if __name__ == "__main__":
    asyncio.run(main())
