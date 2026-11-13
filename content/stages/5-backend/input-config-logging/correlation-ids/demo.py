import asyncio

from correlation import (
    Message, Receive, RequestIdMiddleware, Send,
    configure_logging, downstream_headers, logger, request_id,
)


async def endpoint(scope: Message, receive: Receive, send: Send) -> None:
    logger.info("order.checked")
    print("outbound", downstream_headers())
    await send({"type": "http.response.start", "status": 200, "headers": []})
    await send({"type": "http.response.body", "body": b"ok"})


async def main() -> None:
    configure_logging()
    messages: list[Message] = []

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: Message) -> None:
        messages.append(message)

    # This harness stands in for an authenticated internal caller.
    app = RequestIdMiddleware(endpoint, trusted=True)
    scope: Message = {
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.5"},
        "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/orders", "raw_path": b"/orders", "query_string": b"",
        "root_path": "", "headers": [(b"x-request-id", b"demo-A")],
    }
    await app(scope, receive, send)
    print("response", messages[0]["headers"])
    print("outside", request_id.get())


if __name__ == "__main__":
    asyncio.run(main())
