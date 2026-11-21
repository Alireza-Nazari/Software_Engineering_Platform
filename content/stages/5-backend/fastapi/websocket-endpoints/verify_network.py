"""Check real handshakes, framing, and limits on temporary loopback ports."""

from collections.abc import Iterator
from contextlib import contextmanager
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time

from websockets.exceptions import ConnectionClosed, InvalidStatus
from websockets.sync.client import connect
from websockets.sync.connection import Connection
from websockets.typing import Origin


@contextmanager
def server(module: str) -> Iterator[str]:
    # Pass an already-bound socket to Uvicorn so port selection cannot race.
    with socket.socket() as listener, tempfile.TemporaryFile(mode="w+") as logs:
        listener.bind(("127.0.0.1", 0))
        listener.listen()
        port = listener.getsockname()[1]
        process = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", f"{module}:app",
             "--fd", str(listener.fileno()), "--ws", "websockets",
             "--ws-max-size", "1024", "--ws-max-queue", "16"],
            cwd=Path(__file__).parent,
            pass_fds=(listener.fileno(),), stdout=logs, stderr=logs,
        )
        try:
            deadline = time.monotonic() + 10
            while time.monotonic() < deadline:
                logs.seek(0)
                if "Application startup complete" in logs.read():
                    break
                if process.poll() is not None:
                    raise AssertionError("Uvicorn exited during startup")
                time.sleep(0.02)
            else:
                raise AssertionError("Uvicorn startup timed out")
            yield f"ws://127.0.0.1:{port}"
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait(timeout=5)


def closed_with(connection: Connection, code: int) -> None:
    try:
        connection.recv(timeout=5)
    except ConnectionClosed as exc:
        assert exc.rcvd is not None and exc.rcvd.code == code
    else:
        raise AssertionError(f"expected close code {code}")


def check_echo() -> None:
    with server("echo") as base:
        for text in ("x" * 1024, "é" * 512):
            with connect(base + "/ws", proxy=None, open_timeout=5, close_timeout=5) as ws:
                assert ws.response is not None and ws.response.status_code == 101
                ws.send(text)
                assert ws.recv(timeout=5) == "echo: " + text
                ws.send(text + "x")
                closed_with(ws, 1009)
        with connect(base + "/ws", proxy=None, open_timeout=5, close_timeout=5) as ws:
            ws.send(["frag", "mented"])
            assert ws.recv(timeout=5) == "echo: fragmented"
    print("echo: HTTP 101, byte boundaries, fragmented message passed")


def check_authorization() -> None:
    with server("authorized") as base:
        cases = (
            (None, "demo-session", "draft"),
            ("https://wrong.example", "demo-session", "draft"),
            ("https://board.example", None, "draft"),
            ("https://board.example", "unknown-session", "draft"),
            ("https://board.example", "demo-session", "private"),
        )
        for origin, session, board in cases:
            headers = {} if session is None else {"Cookie": f"session={session}"}
            try:
                with connect(base + f"/boards/{board}/ws", origin=Origin(origin) if origin else None,
                             additional_headers=headers, proxy=None,
                             open_timeout=5, close_timeout=5):
                    raise AssertionError("unauthorized connection accepted")
            except InvalidStatus as exc:
                assert exc.response.status_code == 403
        with connect(base + "/boards/draft/ws", origin=Origin("https://board.example"),
                     additional_headers={"Cookie": "session=demo-session"}, proxy=None,
                     open_timeout=5, close_timeout=5) as ws:
            assert json.loads(ws.recv(timeout=5)) == {
                "kind": "ready", "board": "draft", "user": "mira",
            }
            closed_with(ws, 1000)
    print("authorization: five HTTP 403 denials, allowed greeting, close 1000 passed")


def check_validation() -> None:
    with server("validated") as base:
        with connect(base + "/ws", proxy=None, open_timeout=5, close_timeout=5) as ws:
            ws.send("{")
            assert json.loads(ws.recv(timeout=5))["kind"] == "error"
            ws.send('{"kind":"say","text":" ok "}')
            assert json.loads(ws.recv(timeout=5)) == {"kind": "ack", "text": "ok"}
            ws.send(b"binary")
            closed_with(ws, 1003)
    print("validation: invalid input, recovery, binary close 1003 passed")


if __name__ == "__main__":
    check_echo()
    check_authorization()
    check_validation()
