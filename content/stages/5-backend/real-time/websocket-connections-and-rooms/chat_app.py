"""A small, ephemeral room service. Authentication must be supplied by its host."""

import asyncio
from contextlib import suppress
from typing import Annotated

from fastapi import Depends, FastAPI, WebSocket, WebSocketDisconnect, WebSocketException
from starlette.websockets import WebSocketState

from rooms import Hub, Peer

app = FastAPI()
hub = Hub()
GRANTS = {"alice": frozenset({"blue"}), "bob": frozenset({"blue", "green"})}
ORIGIN = "https://chat.example"


async def authenticated_user() -> str:
    # A real host replaces this dependency with its verified session lookup.
    raise WebSocketException(code=1008)


async def receive_messages(ws: WebSocket, peer: Peer, room: str) -> int:
    while True:
        event = await ws.receive()
        if event["type"] == "websocket.disconnect":
            return 1000
        text = event.get("text")
        if not isinstance(text, str):
            return 1003  # binary frame: unacceptable data type
        if len(text.encode("utf-8")) > 1024:
            return 1009  # message too big
        hub.publish(peer, room, text)


async def write_messages(ws: WebSocket, peer: Peer) -> None:
    while True:
        message = await peer.outbox.get()
        await asyncio.wait_for(ws.send_text(message), timeout=2.0)


@app.websocket("/ws/{room}")
async def chat(
    ws: WebSocket,
    room: str,
    user: Annotated[str, Depends(authenticated_user)],
) -> None:
    allowed = GRANTS.get(user, frozenset())
    if ws.headers.get("origin") != ORIGIN or room not in allowed:
        await ws.close(code=1008)
        return
    await ws.accept()
    peer = hub.connect(user, allowed)
    code = 1000
    tasks: list[asyncio.Task[object]] = []
    try:
        hub.join(peer, room)
        peer.outbox.put_nowait(f"joined {room}")
        receiver = asyncio.create_task(receive_messages(ws, peer, room))
        writer = asyncio.create_task(write_messages(ws, peer))
        stopper = asyncio.create_task(peer.stopped.wait())
        tasks = [receiver, writer, stopper]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            task.result()
        code = receiver.result() if receiver in done else 1000
        if stopper in done:
            code = 1008
    except (WebSocketDisconnect, OSError):
        pass
    except TimeoutError:
        code = 1011
    except PermissionError:
        code = 1008
    except Exception:
        code = 1011
        raise
    finally:
        hub.disconnect(peer)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        if (
            ws.client_state is WebSocketState.CONNECTED
            and ws.application_state is WebSocketState.CONNECTED
        ):
            with suppress(WebSocketDisconnect, OSError, TimeoutError):
                await asyncio.wait_for(ws.close(code=code), timeout=1.0)
