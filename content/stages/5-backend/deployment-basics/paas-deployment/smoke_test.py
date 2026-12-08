"""Exercise the WSGI application in memory, without opening a socket."""

import json
from io import BytesIO, StringIO
from wsgiref.handlers import SimpleHandler
from wsgiref.util import setup_testing_defaults
from wsgiref.validate import validator
from wsgiref.types import WSGIEnvironment

from app import SETTINGS, app


def request(path: str) -> tuple[str, str]:
    env: WSGIEnvironment = {}
    setup_testing_defaults(env)
    env["PATH_INFO"] = path
    env["QUERY_STRING"] = ""
    output, errors = BytesIO(), StringIO()
    handler = SimpleHandler(BytesIO(), output, errors, env)
    handler.run(validator(app))
    assert not errors.getvalue(), errors.getvalue()
    headers, body = output.getvalue().split(b"\r\n\r\n", 1)
    status = headers.split(b"\r\n", 1)[0].decode("ascii")
    return status, body.decode("utf-8").rstrip("\n")


if __name__ == "__main__":
    print(f"config: {SETTINGS.environment}, port={SETTINGS.port}")
    cases = (
        ("/healthz", "HTTP/1.0 200 OK", {"status": "ok"}),
        ("/", "HTTP/1.0 200 OK", {"message": SETTINGS.greeting}),
        ("/missing", "HTTP/1.0 404 Not Found", {"error": "not found"}),
    )
    for path, expected_status, expected_body in cases:
        status, body = request(path)
        assert status == expected_status, (path, status)
        assert json.loads(body) == expected_body, (path, body)
        print(f"{path}: {status}; {body}")
    print("smoke test: passed")
