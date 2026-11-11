"""A small WSGI application, also callable without a network server."""

from collections.abc import Callable
from typing import Any


def app(
    environ: dict[str, Any],
    start_response: Callable[[str, list[tuple[str, str]]], object],
) -> list[bytes]:
    body = b"hello\n"
    start_response(
        "200 OK",
        [("Content-Type", "text/plain"), ("Content-Length", str(len(body)))],
    )
    return [body]


if __name__ == "__main__":
    def report(status: str, headers: list[tuple[str, str]]) -> None:
        print(status)

    print(b"".join(app({}, report)).decode(), end="")
