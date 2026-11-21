from typing import Annotated

from fastapi import Cookie, Depends, FastAPI, WebSocket, WebSocketDisconnect, WebSocketException
from fastapi.testclient import TestClient

app = FastAPI()
SESSIONS = {"demo-session": "mira"}  # Fixed test data, never real credentials.


async def current_user(
    websocket: WebSocket,
    session: Annotated[str | None, Cookie()] = None,
) -> str:
    if websocket.headers.get("origin") != "https://board.example":
        raise WebSocketException(code=1008)
    user = SESSIONS.get(session or "")
    if user is None:
        raise WebSocketException(code=1008)
    return user


@app.websocket("/boards/{board}/ws")
async def board_socket(
    websocket: WebSocket,
    board: str,
    user: Annotated[str, Depends(current_user)],
) -> None:
    if (user, board) != ("mira", "draft"):
        raise WebSocketException(code=1008)
    await websocket.accept()
    await websocket.send_json({"kind": "ready", "board": board, "user": user})
    await websocket.close(code=1000)


if __name__ == "__main__":
    with TestClient(app) as client:
        cases = (
            ("missing session", "https://board.example", "draft", None),
            ("wrong origin", "https://wrong.example", "draft", "demo-session"),
            ("wrong board", "https://board.example", "private", "demo-session"),
            ("allowed", "https://board.example", "draft", "demo-session"),
        )
        for label, origin, board, session in cases:
            client.cookies.clear()
            if session is not None:
                client.cookies.set("session", session)
            try:
                with client.websocket_connect(
                    f"/boards/{board}/ws", headers={"origin": origin}
                ) as socket:
                    print(label + ":", socket.receive_json())
            except WebSocketDisconnect as exc:
                print(label + ": denied in TestClient:", exc.code)
