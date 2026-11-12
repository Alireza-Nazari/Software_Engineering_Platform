"""Minimal room endpoint: accept, join, receive, always disconnect. No writer task yet."""

from fastapi import FastAPI, WebSocket

from rooms import Hub

app = FastAPI()
hub = Hub()


@app.websocket("/ws/{room}")
async def chat(ws: WebSocket, room: str) -> None:
    await ws.accept()
    peer = hub.connect("guest", frozenset({room}))
    try:
        hub.join(peer, room)
        while True:
            event = await ws.receive()
            if event["type"] == "websocket.disconnect":
                break
            hub.publish(peer, room, event.get("text") or "")
    finally:
        hub.disconnect(peer)
