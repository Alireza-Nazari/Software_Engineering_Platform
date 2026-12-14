"""Check the WSGI contract without starting an HTTP server."""

import json
from collections.abc import Callable
from types import TracebackType
from unittest.mock import patch
from wsgiref.types import WSGIEnvironment
from wsgiref.util import setup_testing_defaults
from wsgiref.validate import validator

from app import application


def request(path: str, label: str | None) -> tuple[str, bytes]:
    environ: WSGIEnvironment = {}
    setup_testing_defaults(environ)
    environ["PATH_INFO"] = path
    environ["QUERY_STRING"] = ""
    statuses: list[str] = []
    response_headers: dict[str, str] = {}

    def start_response(
        status: str,
        headers: list[tuple[str, str]],
        exc_info: (
            tuple[type[BaseException], BaseException, TracebackType | None]
            | tuple[None, None, None]
            | None
        ) = None,
    ) -> Callable[[bytes], None]:
        if exc_info is not None and exc_info[1] is not None:
            raise exc_info[1].with_traceback(exc_info[2])
        statuses.append(status)
        response_headers.update(headers)
        return lambda data: None

    settings = {} if label is None else {"APP_LABEL": label}
    with patch.dict("os.environ", settings, clear=True):
        response = validator(application)(environ, start_response)
        try:
            body = b"".join(response)
        finally:
            close = getattr(response, "close", None)
            if close is not None:
                close()
    assert len(statuses) == 1
    assert response_headers["Content-Type"] == "application/json"
    assert int(response_headers["Content-Length"]) == len(body)
    return statuses[0], body


if __name__ == "__main__":
    status, body = request("/", "staging")
    assert status == "200 OK"
    assert json.loads(body) == {"label": "staging", "message": "hello"}
    print(status)
    print(body.decode(), end="")
    status, body = request("/health", None)
    assert (status, json.loads(body)) == ("200 OK", {"status": "ok"})
    print(body.decode(), end="")
    status, body = request("/missing", None)
    assert (status, json.loads(body)) == ("404 Not Found", {"error": "not found"})
    print(status)
    assert json.loads(request("/", None)[1])["label"] == "local"
    assert json.loads(request("/", "production")[1])["label"] == "production"
    print("App checks passed")
