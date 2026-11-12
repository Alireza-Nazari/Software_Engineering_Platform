"""Regression checks; run directly with python3 -B test_rooms.py."""

import asyncio
import unittest

from fastapi.testclient import TestClient
from starlette.types import Message
from starlette.websockets import WebSocket, WebSocketDisconnect

from chat_app import app, authenticated_user, chat, hub
from chat_demo import headers, test_user
from rooms import Hub


class RegistryTests(unittest.TestCase):
    def test_identity_authorization_and_cleanup(self) -> None:
        local = Hub()
        first = local.connect("alice", frozenset({"blue", "green"}))
        second = local.connect("alice", frozenset({"blue"}))
        local.join(first, "blue")
        local.join(first, "blue")
        local.join(first, "green")
        local.join(second, "blue")
        with self.assertRaises(PermissionError):
            local.join(second, "green")
        self.assertNotIn(second, local.rooms["green"])
        local.disconnect(first)
        local.disconnect(first)
        self.assertEqual(local.peers, {second})
        self.assertEqual(local.rooms, {"blue": {second}})
        self.assertEqual(second.rooms, {"blue"})
        with self.assertRaises(PermissionError):
            local.publish(first, "blue", "stale sender")

    def test_leave_preserves_connection_and_other_room(self) -> None:
        local = Hub()
        peer = local.connect("bob", frozenset({"blue", "green"}))
        local.join(peer, "blue")
        local.join(peer, "green")
        local.leave(peer, "blue")
        local.leave(peer, "blue")
        self.assertIn(peer, local.peers)
        self.assertEqual(peer.rooms, {"green"})
        self.assertEqual(local.rooms, {"green": {peer}})
        with self.assertRaises(PermissionError):
            local.publish(peer, "blue", "not joined")

    def test_overflow_isolated_and_order_preserved(self) -> None:
        local = Hub(capacity=2)
        fast = local.connect("fast", frozenset({"blue"}))
        slow = local.connect("slow", frozenset({"blue"}))
        local.join(fast, "blue")
        local.join(slow, "blue")
        for n in range(3):
            local.publish(fast, "blue", str(n))
            self.assertEqual(fast.outbox.get_nowait(), f"fast: {n}")
        self.assertEqual(slow.outbox.qsize(), 2)
        self.assertTrue(slow.stopped.is_set())
        self.assertEqual(local.rooms, {"blue": {fast}})
        self.assertEqual(slow.outbox.get_nowait(), "fast: 0")
        self.assertEqual(slow.outbox.get_nowait(), "fast: 1")

    def test_positive_capacity_required(self) -> None:
        for capacity in (0, -1):
            with self.assertRaises(ValueError):
                Hub(capacity)


class EndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.assertFalse(hub.peers)
        self.assertFalse(hub.rooms)
        app.dependency_overrides[authenticated_user] = test_user

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        self.assertFalse(hub.peers)
        self.assertFalse(hub.rooms)

    def test_rooms_do_not_leak(self) -> None:
        with TestClient(app) as client:
            with client.websocket_connect("/ws/blue", headers=headers("alice")) as blue:
                self.assertEqual(blue.receive_text(), "joined blue")
                with client.websocket_connect("/ws/green", headers=headers("bob")) as green:
                    self.assertEqual(green.receive_text(), "joined green")
                    blue.send_text("private blue")
                    self.assertEqual(blue.receive_text(), "alice: private blue")
                    green.send_text("green marker")
                    # A leaked blue event would appear before this marker.
                    self.assertEqual(green.receive_text(), "bob: green marker")

    def test_closing_one_tab_preserves_the_other(self) -> None:
        with TestClient(app) as client:
            with client.websocket_connect("/ws/blue", headers=headers("alice")) as first:
                first.receive_text()
                with client.websocket_connect("/ws/blue", headers=headers("alice")) as second:
                    second.receive_text()
                    first.send_text("both tabs")
                    self.assertEqual(first.receive_text(), "alice: both tabs")
                    self.assertEqual(second.receive_text(), "alice: both tabs")
                first.send_text("one tab")
                self.assertEqual(first.receive_text(), "alice: one tab")

    def test_rejected_handshakes_leave_no_state(self) -> None:
        attempts = [
            ("/ws/green", headers("alice")),
            ("/ws/blue", {"origin": "https://untrusted.example", "x-test-user": "alice"}),
            ("/ws/blue", headers("unknown")),
        ]
        with TestClient(app) as client:
            for path, request_headers in attempts:
                with self.assertRaises(WebSocketDisconnect):
                    with client.websocket_connect(path, headers=request_headers):
                        self.fail("handshake should be rejected")
                self.assertFalse(hub.peers)

    def test_invalid_payloads_close_with_specific_codes(self) -> None:
        with TestClient(app) as client:
            for binary, expected in ((False, 1009), (True, 1003)):
                with client.websocket_connect("/ws/blue", headers=headers("alice")) as ws:
                    ws.receive_text()
                    if binary:
                        ws.send_bytes(b"binary")
                    else:
                        ws.send_text("x" * 1025)
                    with self.assertRaises(WebSocketDisconnect) as caught:
                        ws.receive_text()
                    self.assertEqual(caught.exception.code, expected)


class FailureTests(unittest.IsolatedAsyncioTestCase):
    async def test_send_failure_cleans_registry_and_tasks(self) -> None:
        incoming: asyncio.Queue[Message] = asyncio.Queue()
        incoming.put_nowait({"type": "websocket.connect"})

        async def receive() -> Message:
            return await incoming.get()

        async def send(message: Message) -> None:
            if message["type"] == "websocket.send":
                raise OSError("simulated broken transport")

        ws = WebSocket(
            {"type": "websocket", "headers": [(b"origin", b"https://chat.example")]},
            receive,
            send,
        )
        await asyncio.wait_for(chat(ws, "blue", "alice"), timeout=1.0)
        self.assertFalse(hub.peers)
        self.assertFalse(hub.rooms)
        others = asyncio.all_tasks() - {asyncio.current_task()}
        self.assertFalse(others)

    async def test_cancellation_cleans_registry_and_tasks(self) -> None:
        incoming: asyncio.Queue[Message] = asyncio.Queue()
        incoming.put_nowait({"type": "websocket.connect"})
        sent = asyncio.Event()

        async def receive() -> Message:
            return await incoming.get()

        async def send(message: Message) -> None:
            if message["type"] == "websocket.send":
                sent.set()

        ws = WebSocket(
            {"type": "websocket", "headers": [(b"origin", b"https://chat.example")]},
            receive,
            send,
        )
        task = asyncio.create_task(chat(ws, "blue", "alice"))
        await asyncio.wait_for(sent.wait(), timeout=1.0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertFalse(hub.peers)
        self.assertFalse(hub.rooms)
        others = asyncio.all_tasks() - {asyncio.current_task()}
        self.assertFalse(others)


if __name__ == "__main__":
    unittest.main()
