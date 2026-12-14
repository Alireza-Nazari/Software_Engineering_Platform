"""A small WSGI app for the Docker image lesson."""

import json
import os
from wsgiref.types import StartResponse, WSGIEnvironment


def application(environ: WSGIEnvironment, start_response: StartResponse) -> list[bytes]:
    path = environ.get("PATH_INFO", "/")
    status = "200 OK"
    if path == "/health":
        payload = {"status": "ok"}
    elif path == "/":
        payload = {"label": os.environ.get("APP_LABEL", "local"), "message": "hello"}
    else:
        status = "404 Not Found"
        payload = {"error": "not found"}
    body = (json.dumps(payload, sort_keys=True) + "\n").encode("utf-8")
    start_response(status, [
        ("Content-Type", "application/json"),
        ("Content-Length", str(len(body))),
    ])
    return [body]
