"""A small WSGI app with no database and no persistent local state."""

import json
import os
from wsgiref.types import StartResponse, WSGIEnvironment

from settings import load_settings

SETTINGS = load_settings(os.environ)


def app(environ: WSGIEnvironment, start_response: StartResponse) -> list[bytes]:
    path = environ.get("PATH_INFO", "/")
    if path == "/healthz":
        status, payload = "200 OK", {"status": "ok"}
    elif path == "/":
        status, payload = "200 OK", {"message": SETTINGS.greeting}
    else:
        status, payload = "404 Not Found", {"error": "not found"}
    body = (json.dumps(payload, sort_keys=True) + "\n").encode("utf-8")
    start_response(status, [
        ("Content-Type", "application/json"),
        ("Content-Length", str(len(body))),
    ])
    return [body]
