from typing import Literal

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.testclient import TestClient
from pydantic import BaseModel, ConfigDict, Field, ValidationError

app = FastAPI()


class Say(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Literal["say"]
    text: str = Field(min_length=1, max_length=80)


@app.websocket("/ws")
async def validated(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            event = await websocket.receive()
            if event["type"] == "websocket.disconnect":
                return
            raw = event.get("text")
            if raw is None:
                await websocket.close(code=1003)
                return
            if len(raw.encode("utf-8")) > 1024:
                await websocket.close(code=1009)
                return
            try:
                message = Say.model_validate_json(raw)
            except ValidationError:
                await websocket.send_json({"kind": "error", "detail": "invalid message"})
                continue
            await websocket.send_json({"kind": "ack", "text": message.text})
    except WebSocketDisconnect:
        pass


if __name__ == "__main__":
    with TestClient(app) as client:
        with client.websocket_connect("/ws") as socket:
            for raw in ('{"kind":"say","text":" hello "}', '{',
                        '{"kind":"say","text":"   "}', '{"kind":"say","text":"ok"}'):
                socket.send_text(raw)
                print(socket.receive_json())
            socket.send_bytes(b"unsupported")
            try:
                socket.receive_text()
            except WebSocketDisconnect as exc:
                print("closed:", exc.code)
        with client.websocket_connect("/ws") as socket:
            socket.send_text(" " * 1025)
            try:
                socket.receive_text()
            except WebSocketDisconnect as exc:
                print("oversized message closed:", exc.code)
