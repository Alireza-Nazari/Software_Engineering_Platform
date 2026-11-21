from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.testclient import TestClient

app = FastAPI()
audit: list[str] = []  # A test observation, not a production log store.


@app.websocket("/ws")
async def echo(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            text = await websocket.receive_text()
            await websocket.send_text("echo: " + text)
    except WebSocketDisconnect:
        pass
    finally:
        audit.append("released")


if __name__ == "__main__":
    with TestClient(app) as client:
        with client.websocket_connect("/ws") as socket:
            for text in ("one", "two"):
                socket.send_text(text)
                print(socket.receive_text())
    print(audit)
