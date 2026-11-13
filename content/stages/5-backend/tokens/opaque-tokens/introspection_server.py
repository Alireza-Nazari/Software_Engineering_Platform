"""Tiny RFC 7662 introspection endpoint (stdlib only, teaching model)."""
import base64
import hmac
import json
from hashlib import sha256
from typing import Any
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs

NOW = 100
API_CREDENTIALS = "orders-api:s3cret"  # the API's own service credential
DEMO_TOKEN = "demo-token-not-for-production"
RECORDS: dict[str, dict[str, Any]] = {
    sha256(DEMO_TOKEN.encode()).hexdigest(): {
        "sub": "user-17", "aud": "orders-api",
        "scope": "orders:read", "exp": 160, "revoked": False,
    }
}

class Handler(BaseHTTPRequestHandler):
    def reply(self, status: int, body: dict[str, Any], extra: dict[str, str] | None = None) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def authenticated(self) -> bool:
        header = self.headers.get("Authorization", "")
        if not header.startswith("Basic "):
            return False
        try:
            supplied = base64.b64decode(header[6:]).decode()
        except ValueError:
            return False
        return hmac.compare_digest(supplied, API_CREDENTIALS)

    def do_POST(self) -> None:
        if self.path != "/introspect":
            return self.reply(404, {"error": "not_found"})
        length = int(self.headers.get("Content-Length", "0"))
        form = parse_qs(self.rfile.read(length).decode())
        if not self.authenticated():
            return self.reply(401, {"error": "invalid_client"},
                              {"WWW-Authenticate": 'Basic realm="introspect"'})
        token = form.get("token", [""])[0]
        row = RECORDS.get(sha256(token.encode()).hexdigest())
        if row is None or row["revoked"] or NOW >= row["exp"]:
            return self.reply(200, {"active": False})
        self.reply(200, {"active": True, "sub": row["sub"], "aud": row["aud"],
                         "scope": row["scope"], "exp": row["exp"],
                         "token_type": "Bearer"})

    def log_message(self, *args: object) -> None:
        pass

if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8099), Handler).serve_forever()
