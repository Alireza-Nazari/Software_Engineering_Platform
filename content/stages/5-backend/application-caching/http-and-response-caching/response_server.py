"""A tiny stdlib HTTP server for the catalog response cache; Python 3.13."""

from dataclasses import dataclass
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import time


@dataclass(frozen=True)
class Entry:
    body: bytes
    etag: str
    expires_at: float


ENTRIES: dict[str, Entry] = {}
BUILDS = 0
TTL_SECONDS = 10


def resolve_language(header: str) -> str:
    """Map a raw Accept-Language value onto the two supported variants."""
    return "fr" if header.strip().lower().startswith("fr") else "en"


def render(language: str, price: int = 20) -> bytes:
    global BUILDS
    BUILDS += 1
    name = {"en": "Mug", "fr": "Tasse"}[language]
    return json.dumps(
        {"name": name, "price": price}, sort_keys=True, separators=(",", ":")
    ).encode("utf-8")


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: object) -> None:
        return  # keep the terminal quiet

    def do_GET(self) -> None:
        if self.path == "/member":
            body = render("en", price=18)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path != "/catalog":
            self.send_error(404)
            return
        language = resolve_language(self.headers.get("Accept-Language", ""))
        now = time.monotonic()
        entry = ENTRIES.get(language)
        source = "HIT"
        if entry is None or now >= entry.expires_at:
            body = render(language)
            tag = '"' + sha256(body).hexdigest()[:12] + '"'
            entry = Entry(body, tag, now + TTL_SECONDS)
            ENTRIES[language] = entry
            source = "MISS"
        headers = {
            "Cache-Control": "public, no-cache",
            "Vary": "Accept-Language",
            "ETag": entry.etag,
            "X-Cache": source,
            "X-Builds": str(BUILDS),
        }
        if self.headers.get("If-None-Match") == entry.etag:
            self.send_response(304)
            for name, value in headers.items():
                self.send_header(name, value)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        for name, value in headers.items():
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(entry.body)))
        self.end_headers()
        self.wfile.write(entry.body)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8731), Handler).serve_forever()
