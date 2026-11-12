import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from typing import Any

import requests
import vcr  # type: ignore[import-untyped]


def public_quote(payload: dict[str, Any]) -> dict[str, Any]:
    """Allowlist: keep only the approved fields."""
    return {"cents": payload["cents"], "currency": payload["currency"]}


def sanitize_response(response: dict[str, Any]) -> dict[str, Any]:
    payload = json.loads(response["body"]["string"])
    response["body"]["string"] = json.dumps(public_quote(payload)).encode()
    response["headers"].pop("Set-Cookie", None)  # headers can leak too
    return response


class Handler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        body = b'{"cents": 700, "currency": "USD", "email": "demo@example.test"}'
        self.send_response_only(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass


server = HTTPServer(("127.0.0.1", 0), Handler)
Thread(target=server.serve_forever, daemon=True).start()
recorder = vcr.VCR(before_record_response=sanitize_response)
try:
    with TemporaryDirectory(dir=Path(__file__).parent) as folder:
        path = str(Path(folder) / "quote.yaml")
        with recorder.use_cassette(path, record_mode="once"):
            requests.get(f"http://127.0.0.1:{server.server_port}/quote", timeout=2.0)
        saved = Path(path).read_text()
        print("email saved:", "demo@example.test" in saved)
        print("cents saved:", "700" in saved)
finally:
    server.shutdown()
    server.server_close()
