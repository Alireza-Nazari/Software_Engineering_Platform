from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.testclient import TestClient

app = FastAPI()


@app.websocket("/ws")
async def hello(websocket: WebSocket) -> None:
    await websocket.accept()
    await websocket.send_text("ready")
    await websocket.close(code=1000)


if __name__ == "__main__":
    with TestClient(app) as client:
        with client.websocket_connect("/ws") as socket:
            print(socket.receive_text())
            try:
                socket.receive_text()
            except WebSocketDisconnect as exc:
                print("closed:", exc.code)
