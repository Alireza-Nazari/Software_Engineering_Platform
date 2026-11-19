"""Observe Starlette's application events without opening a network port."""

import asyncio

from fastapi import WebSocket
from starlette.types import Message

from hello import hello


async def main() -> None:
    async def receive() -> Message:
        event: Message = {"type": "websocket.connect"}
        print("server -> app:", event)
        return event

    async def send(event: Message) -> None:
        print("app -> server:", event)

    socket = WebSocket({"type": "websocket", "path": "/ws", "headers": []}, receive, send)
    await hello(socket)


if __name__ == "__main__":
    asyncio.run(main())
