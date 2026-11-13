"""Tiny RFC 7662 introspection endpoint (stdlib only, teaching model)."""
import base64
import hmac
import json
from hashlib import sha256
from typing import Any
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs

NOW = 100  # fixed test seconds, not the wall clock
SERVICE_CREDENTIALS = {
    "orders-api:s3cret": "orders-api",
    "billing-api:billing-secret": "billing-api",
}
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

    def authenticated_service(self) -> str | None:
        header = self.headers.get("Authorization", "")
        if not header.startswith("Basic "):
            return None
        try:
            supplied = base64.b64decode(header[6:], validate=True)
        except ValueError:
            return None
        for credential, service in SERVICE_CREDENTIALS.items():
            if hmac.compare_digest(supplied, credential.encode()):
                return service
        return None

    def do_POST(self) -> None:
        if self.path != "/introspect":
            return self.reply(404, {"error": "not_found"})
        length = int(self.headers.get("Content-Length", "0"))
        form = parse_qs(self.rfile.read(length).decode())
        caller = self.authenticated_service()
        if caller is None:
            return self.reply(401, {"error": "invalid_client"},
                              {"WWW-Authenticate": 'Basic realm="introspect"'})
        token = form.get("token", [""])[0]
        row = RECORDS.get(sha256(token.encode()).hexdigest())
        if row is None or row["revoked"] or NOW >= row["exp"] or row["aud"] != caller:
            return self.reply(200, {"active": False})
        self.reply(200, {"active": True, "sub": row["sub"], "aud": row["aud"],
                         "scope": row["scope"], "exp": row["exp"],
                         "token_type": "Bearer"})

    def log_message(self, *args: object) -> None:
        pass

if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8099), Handler).serve_forever()
