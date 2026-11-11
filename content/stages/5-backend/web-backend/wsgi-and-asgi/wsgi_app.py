from collections.abc import Callable
from typing import Any
from wsgiref.util import setup_testing_defaults

Headers = list[tuple[str, str]]
StartResponse = Callable[[str, Headers], object]


def app(environ: dict[str, Any], start_response: StartResponse) -> list[bytes]:
    body = f"Hello, {environ['PATH_INFO']}!\n".encode("utf-8")
    start_response("200 OK", [
        ("Content-Type", "text/plain; charset=utf-8"),
        ("Content-Length", str(len(body))),
    ])
    return [body]


def main() -> None:
    environ: dict[str, Any] = {}
    setup_testing_defaults(environ)
    environ["PATH_INFO"] = "/hello"

    def capture(status: str, headers: Headers) -> None:
        print(status)
        print(headers)

    chunks = app(environ, capture)
    print(b"".join(chunks).decode("utf-8"), end="")


if __name__ == "__main__":
    main()
