from fastapi import FastAPI, WebSocket
from fastapi.testclient import TestClient

app = FastAPI()


@app.websocket("/ws")
async def broken(websocket: WebSocket) -> None:
    await websocket.send_text("ready")  # BUG: the handshake has not been accepted.


if __name__ == "__main__":
    try:
        with TestClient(app) as client:
            with client.websocket_connect("/ws"):
                pass
    except RuntimeError as exc:
        print(type(exc).__name__ + ": " + str(exc))
