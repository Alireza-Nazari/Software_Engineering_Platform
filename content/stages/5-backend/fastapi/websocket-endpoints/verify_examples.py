"""Check the lesson endpoints with the pinned laboratory environment."""

import asyncio
import json

from fastapi import WebSocket, WebSocketDisconnect
from fastapi.testclient import TestClient
from starlette.types import Message

import authorized
import broken_accept
import echo
import hello
import validated


def test_greeting_and_normal_close() -> None:
    with TestClient(hello.app) as client:
        with client.websocket_connect("/ws") as socket:
            assert socket.receive_text() == "ready"
            assert socket.receive() == {"type": "websocket.close", "code": 1000, "reason": ""}


def test_broken_accept() -> None:
    try:
        with TestClient(broken_accept.app) as client:
            with client.websocket_connect("/ws"):
                raise AssertionError("the broken endpoint accepted")
    except RuntimeError as exc:
        assert "but got 'websocket.send'" in str(exc)
    else:
        raise AssertionError("missing acceptance was not detected")


def test_echo_and_disconnect_cleanup() -> None:
    echo.audit.clear()
    with TestClient(echo.app) as client:
        for _ in range(2):
            with client.websocket_connect("/ws") as socket:
                for text in ("one", "two"):
                    socket.send_text(text)
                    assert socket.receive_text() == "echo: " + text
    assert echo.audit == ["released", "released"]


async def fail_during_send(error: Exception) -> None:
    # Use Starlette's real wrapper with a failing transport send callback.
    incoming = iter([
        {"type": "websocket.connect"},
        {"type": "websocket.receive", "text": "one"},
    ])

    async def receive() -> Message:
        return next(incoming)

    async def send(event: Message) -> None:
        if event["type"] == "websocket.send":
            raise error

    socket = WebSocket({"type": "websocket", "path": "/ws", "headers": []}, receive, send)
    await echo.echo(socket)


def test_cleanup_on_transport_failure() -> None:
    echo.audit.clear()
    asyncio.run(fail_during_send(OSError("peer left")))
    assert echo.audit == ["released"]


def test_cleanup_without_hiding_programming_errors() -> None:
    echo.audit.clear()
    try:
        asyncio.run(fail_during_send(RuntimeError("broken send")))
    except RuntimeError as exc:
        assert str(exc) == "broken send"
    else:
        raise AssertionError("the handler hid a programming error")
    assert echo.audit == ["released"]


def test_invalid_messages_then_recovery() -> None:
    invalid = ["", "{", "null", "[]", "42", "true", '"text"', "{}", '{"kind":"say"}']
    invalid_texts: tuple[object, ...] = (None, 7, False, [], {}, "", " \t\n ", "x" * 81, "\ud800")
    invalid.extend(json.dumps(value) for value in (
        {"text": "ok"},
        {"kind": "say", "text": "ok", "admin": True},
        {"kind": " say ", "text": "ok"},
        {"kind": "delete", "text": "ok"},
        *({"kind": "say", "text": value} for value in invalid_texts),
    ))
    with TestClient(validated.app) as client:
        with client.websocket_connect("/ws") as socket:
            for raw in invalid:
                socket.send_text(raw)
                assert socket.receive_json() == {"kind": "error", "detail": "invalid message"}
            for text in ("x", "x" * 80, "é" * 80):
                socket.send_json({"kind": "say", "text": "\t" + text + "\n"})
                assert socket.receive_json() == {"kind": "ack", "text": text}


def test_raw_byte_boundary() -> None:
    with TestClient(validated.app) as client:
        for text in ("ok", "é" * 80):
            raw = json.dumps({"kind": "say", "text": text}, ensure_ascii=False)
            padded = raw + " " * (1024 - len(raw.encode("utf-8")))
            with client.websocket_connect("/ws") as socket:
                socket.send_text(padded)
                assert socket.receive_json() == {"kind": "ack", "text": text}
                socket.send_text(padded + " ")
                assert socket.receive()["code"] == 1009


def test_binary_rejection() -> None:
    with TestClient(validated.app) as client:
        for data in (b"", b"unsupported"):
            with client.websocket_connect("/ws") as socket:
                socket.send_bytes(data)
                assert socket.receive()["code"] == 1003


def test_authorization_before_acceptance() -> None:
    allowed = "https://board.example"
    cases: tuple[tuple[dict[str, str], str, str | None], ...] = (
        ({}, "draft", "demo-session"),
        ({"origin": "https://wrong.example"}, "draft", "demo-session"),
        ({"origin": allowed}, "draft", None),
        ({"origin": allowed}, "draft", "unknown-session"),
        ({"origin": allowed}, "private", "demo-session"),
    )
    with TestClient(authorized.app) as client:
        for headers, board, session in cases:
            client.cookies.clear()
            if session is not None:
                client.cookies.set("session", session)
            try:
                with client.websocket_connect(f"/boards/{board}/ws", headers=headers):
                    raise AssertionError("unauthorized handshake was accepted")
            except WebSocketDisconnect as exc:
                assert exc.code == 1008
        client.cookies.set("session", "demo-session")
        with client.websocket_connect("/boards/draft/ws", headers={"origin": allowed}) as socket:
            assert socket.receive_json() == {"kind": "ready", "board": "draft", "user": "mira"}
            assert socket.receive()["code"] == 1000


if __name__ == "__main__":
    checks = (
        test_greeting_and_normal_close,
        test_broken_accept,
        test_echo_and_disconnect_cleanup,
        test_cleanup_on_transport_failure,
        test_cleanup_without_hiding_programming_errors,
        test_invalid_messages_then_recovery,
        test_raw_byte_boundary,
        test_binary_rejection,
        test_authorization_before_acceptance,
    )
    for check in checks:
        check()
    print(f"endpoint checks: {len(checks)} passed")
