"""A tiny stdlib HTTP server for the catalog response cache; Python 3.13.

Simplifications: the threaded server has no lock, so two simultaneous misses
for one key can both build it; If-None-Match is an exact string comparison
(no lists, no "*", no weak W/ tags, see RFC 9110 section 13.1.2); the price
never changes while the server runs; the page number only selects the cache
entry, because this demo has one product and every page has the same body.
"""

from dataclasses import dataclass
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import time
from urllib.parse import parse_qs, urlsplit


@dataclass(frozen=True)
class Entry:
    body: bytes
    etag: str
    expires_at: float


ENTRIES: dict[tuple[str, int, str], Entry] = {}
BUILDS = 0
TTL_SECONDS = 10


def resolve_language(header: str) -> str:
    """Map a raw Accept-Language value onto the two supported variants."""
    return "fr" if header.strip().lower().startswith("fr") else "en"


def resolve_page(query: str) -> int:
    """Clamp ?page= to 1..3 so a client cannot create unlimited keys."""
    raw = parse_qs(query).get("page", ["1"])[0]
    return min(max(int(raw), 1), 3) if raw.isdigit() else 1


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
        parts = urlsplit(self.path)
        if parts.path == "/member":
            body = render("en", price=18)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if parts.path != "/catalog":
            self.send_error(404)
            return
        language = resolve_language(self.headers.get("Accept-Language", ""))
        key = ("/catalog", resolve_page(parts.query), language)
        now = time.monotonic()
        entry = ENTRIES.get(key)
        source = "HIT"
        if entry is None or now >= entry.expires_at:
            body = render(language)
            tag = '"' + sha256(body).hexdigest()[:12] + '"'
            entry = Entry(body, tag, now + TTL_SECONDS)
            ENTRIES[key] = entry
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
