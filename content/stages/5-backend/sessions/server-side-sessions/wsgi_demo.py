from collections.abc import Callable, Iterable
from http.cookies import SimpleCookie
from typing import Any

Environ = dict[str, Any]
sessions: dict[str, int] = {}
accounts: dict[int, dict[str, Any]] = {42: {"name": "Mina", "enabled": True}}
reports = {42: "Mina's quarterly report"}

def cookie_header(value: str, max_age: int | None = None) -> str:
    parts = [f"sid={value}"]
    if max_age is not None:
        parts.append(f"Max-Age={max_age}")
    parts += ["Path=/", "Secure", "HttpOnly", "SameSite=Lax"]
    return "; ".join(parts)

def make_app(new_id: Callable[[], str]) -> Callable[..., list[bytes]]:
    def app(environ: Environ, start_response: Callable[..., Any]) -> list[bytes]:
        def reply(status: str, body: str, extra: Iterable[tuple[str, str]] = ()) -> list[bytes]:
            start_response(status, [("Content-Type", "text/plain"), *extra])
            return [body.encode()]

        jar: SimpleCookie = SimpleCookie(environ.get("HTTP_COOKIE", ""))
        sid = jar["sid"].value if "sid" in jar else None
        path, method = environ["PATH_INFO"], environ["REQUEST_METHOD"]

        if path == "/login" and method == "POST":
            new = new_id()
            sessions[new] = 42  # pretend the login checks passed
            return reply("200 OK", "logged in", [("Set-Cookie", cookie_header(new))])

        account_id = sessions.get(sid) if sid else None
        account = accounts.get(account_id) if account_id is not None else None
        if sid is None or account_id is None or account is None or not account["enabled"]:
            return reply("401 Unauthorized", "sign in required")

        if path == "/report" and method == "GET":
            return reply("200 OK", reports[account_id])
        if path == "/logout" and method == "POST":
            sessions.pop(sid, None)
            return reply("200 OK", "logged out", [("Set-Cookie", cookie_header("", 0))])
        return reply("404 Not Found", "no such route")
    return app

def call(app: Callable[..., list[bytes]], method: str, path: str, cookie: str = "") -> str:
    seen: list[str] = []
    def start_response(status: str, headers: list[tuple[str, str]]) -> None:
        seen.append(status)
        seen.extend(f"{k}: {v}" for k, v in headers if k == "Set-Cookie")
    env: Environ = {"REQUEST_METHOD": method, "PATH_INFO": path, "HTTP_COOKIE": cookie}
    body = b"".join(app(env, start_response)).decode()
    return " | ".join([*seen, body])


if __name__ == "__main__":
    from wsgiref.simple_server import make_server
    import secrets
    make_server("127.0.0.1", 8791, make_app(lambda: secrets.token_urlsafe(32))).serve_forever()
