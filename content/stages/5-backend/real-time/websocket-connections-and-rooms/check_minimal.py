"""Run the minimal endpoint in process and confirm that cleanup happens."""

from fastapi.testclient import TestClient

from chat_minimal import app, hub

with TestClient(app) as client:
    with client.websocket_connect("/ws/blue") as ws:
        ws.send_text("hi")
    print("peers after close:", len(hub.peers))
    print("rooms after close:", len(hub.rooms))
