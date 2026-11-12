"""Exercise the real ASGI endpoint in process, without a TCP listener."""

from fastapi import WebSocket
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from chat_app import ORIGIN, app, authenticated_user, hub


async def test_user(ws: WebSocket) -> str:
    return ws.headers.get("x-test-user", "unknown")


def headers(user: str) -> dict[str, str]:
    return {"origin": ORIGIN, "x-test-user": user}


if __name__ == "__main__":
    with TestClient(app) as client:
        try:
            with client.websocket_connect("/ws/blue", headers=headers("alice")):
                raise AssertionError("default authentication should deny")
        except WebSocketDisconnect:
            print("default authentication: denied")

        app.dependency_overrides[authenticated_user] = test_user
        try:
            with client.websocket_connect("/ws/blue", headers=headers("alice")) as alice:
                print(alice.receive_text())
                with client.websocket_connect("/ws/blue", headers=headers("bob")) as bob:
                    print(bob.receive_text())
                    alice.send_text("hello")
                    print("alice received:", alice.receive_text())
                    print("bob received:", bob.receive_text())
                alice.send_text("still here")
                print("after bob left:", alice.receive_text())

            try:
                with client.websocket_connect("/ws/green", headers=headers("alice")):
                    raise AssertionError("alice must not join green")
            except WebSocketDisconnect:
                print("unauthorized room: denied")
        finally:
            app.dependency_overrides.clear()

    assert not hub.peers and not hub.rooms
    print("remaining connections:", len(hub.peers))
    print("remaining rooms:", len(hub.rooms))
