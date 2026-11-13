"""Loopback-only HTTP adapter for the lesson's in-memory AddressService."""

from html import escape
from http import HTTPStatus
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from urllib.parse import parse_qs, urlsplit

from csrf_lab import AddressService


class Handler(BaseHTTPRequestHandler):
    app = AddressService()

    def session_id(self) -> str:
        cookies = SimpleCookie()
        try:
            cookies.load(self.headers.get("Cookie", ""))
        except CookieError:
            return ""
        cookie = cookies.get("sid")
        return cookie.value if cookie is not None else ""

    def reply(
        self, status: int, body: str,
        content_type: str = "text/plain; charset=utf-8",
        cookie: str | None = None,
    ) -> None:
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            self.send_header("Set-Cookie", cookie)
        if status == 405:
            self.send_header("Allow", "GET, POST")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_GET(self) -> None:
        path = urlsplit(self.path).path
        if path == "/login":
            # Teaching shortcut: sign in as Maya without checking credentials.
            sid, token = self.app.open_session("maya")
            self.reply(
                200, token + "\n",
                cookie=f"sid={sid}; Secure; HttpOnly; SameSite=Lax; Path=/",
            )
            return
        if path not in {"/address-form", "/address"}:
            self.reply(404, "Not Found\n")
            return
        session = self.app.sessions.get(self.session_id())
        if session is None:
            self.reply(401, "Unauthorized\n")
            return
        if path == "/address":
            self.reply(200, f"Address: {self.app.addresses[session.user]}\n")
            return
        body = (
            '<form action="/address" method="POST">\n'
            f'  <input type="hidden" name="csrf" value="{escape(session.csrf)}">\n'
            '  <input name="address" value="Office">\n'
            '  <button type="submit">Save</button>\n'
            '</form>\n'
        )
        self.reply(200, body, "text/html; charset=utf-8")

    def do_POST(self) -> None:
        if urlsplit(self.path).path != "/address":
            self.reply(404, "Not Found\n")
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 <= length <= 16_384:
                raise ValueError("Invalid body length")
            fields = parse_qs(
                self.rfile.read(length).decode("utf-8"),
                keep_blank_values=True, max_num_fields=10,
            )
        except (ValueError, UnicodeError):
            self.reply(400, "Bad Request\n")
            return
        supplied = fields.get("csrf", [None])[0]
        address = fields.get("address", [""])[0]
        status = self.app.change_address("POST", self.session_id(), supplied, address)
        if status == 200:
            self.reply(status, f"Address: {address}\n")
        else:
            self.reply(status, HTTPStatus(status).phrase + "\n")

    def reject_method(self) -> None:
        self.reply(405, "Method Not Allowed\n")

    do_PUT = reject_method
    do_PATCH = reject_method
    do_DELETE = reject_method
    do_HEAD = reject_method
    do_OPTIONS = reject_method
    do_TRACE = reject_method


if __name__ == "__main__":
    port = int(os.environ.get("CSRF_PORT", "8000"))
    with HTTPServer(("127.0.0.1", port), Handler) as server:
        print(f"CSRF demo listening on http://127.0.0.1:{port} (Ctrl-C to stop)", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
