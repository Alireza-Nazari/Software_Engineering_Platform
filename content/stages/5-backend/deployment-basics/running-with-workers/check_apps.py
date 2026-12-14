"""Call the apps directly; open no sockets and start no servers."""

import asyncio
import json
import os
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any
from wsgiref.util import setup_testing_defaults
from wsgiref.validate import validator

import asgi_app
import wsgi_app


def check_wsgi() -> None:
    statuses: list[str] = []

    def start_response(
        status: str, headers: list[tuple[str, str]], exc_info: Any = None
    ) -> Callable[[bytes], None]:
        statuses.append(status)
        assert ("Content-Type", "text/plain") in headers
        assert ("Content-Length", "16") in headers
        return lambda chunk: None

    environ: dict[str, Any] = {"QUERY_STRING": ""}
    setup_testing_defaults(environ)
    response = validator(wsgi_app.app)(environ, start_response)
    try:
        body = b"".join(response)
    finally:
        if hasattr(response, "close"):
            response.close()
    assert statuses == ["200 OK"]
    assert body == b"hello from WSGI\n"
    print("WSGI:", statuses[0], body.decode().strip())


async def check_asgi() -> None:
    events: list[asgi_app.Message] = []
    lifespan_in: asyncio.Queue[asgi_app.Message] = asyncio.Queue()
    lifespan_out: asyncio.Queue[asgi_app.Message] = asyncio.Queue()

    async def receive() -> asgi_app.Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: asgi_app.Message) -> None:
        events.append(message)

    scope: asgi_app.Message = {
        "type": "http", "asgi": {"version": "3.0", "spec_version": "2.5"},
        "http_version": "1.1", "method": "GET", "scheme": "http",
        "path": "/", "raw_path": b"/", "query_string": b"",
        "root_path": "", "headers": [],
        "client": ("127.0.0.1", 12345), "server": ("127.0.0.1", 8000),
    }
    # Keep lifespan alive on the same event loop while requests run.
    lifespan = asyncio.create_task(asgi_app.app(
        {"type": "lifespan", "asgi": {"version": "3.0", "spec_version": "2.0"}},
        lifespan_in.get, lifespan_out.put,
    ))
    await lifespan_in.put({"type": "lifespan.startup"})
    assert await asyncio.wait_for(lifespan_out.get(), timeout=2) == {
        "type": "lifespan.startup.complete"
    }
    print("lifespan: startup acknowledged before requests")
    asgi_app.visits = 0
    for expected in (1, 2):
        events.clear()
        await asgi_app.app(scope, receive, send)
        assert [event["type"] for event in events] == [
            "http.response.start", "http.response.body"
        ]
        assert events[0]["status"] == 200
        headers = dict(events[0]["headers"])
        assert headers[b"content-type"] == b"application/json"
        assert int(headers[b"content-length"]) == len(events[1]["body"])
        assert not events[1].get("more_body", False)
        payload = json.loads(events[1]["body"])
        assert payload == {"pid": os.getpid(), "visits": expected}
        print(f"ASGI: 200, visits={payload['visits']}, pid matches=True")

    await lifespan_in.put({"type": "lifespan.shutdown"})
    assert await asyncio.wait_for(lifespan_out.get(), timeout=2) == {
        "type": "lifespan.shutdown.complete"
    }
    await asyncio.wait_for(lifespan, timeout=2)
    print("lifespan: shutdown acknowledged after requests")


def main() -> None:
    check_wsgi()
    asyncio.run(check_asgi())
    fresh = subprocess.check_output(
        [sys.executable, "-B", "-c", "import asgi_app; print(asgi_app.visits)"],
        cwd=Path(__file__).resolve().parent,
        text=True,
    ).strip()
    assert fresh == "0"
    assert asgi_app.visits == 2
    print(f"fresh interpreter visits={fresh}; original interpreter visits=2")


if __name__ == "__main__":
    main()
