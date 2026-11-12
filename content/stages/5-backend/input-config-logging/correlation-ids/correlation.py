import json
import logging
import re
import sys
from collections.abc import Awaitable, Callable
from contextvars import ContextVar
from typing import Any
from uuid import uuid4

type Message = dict[str, Any]
type Receive = Callable[[], Awaitable[Message]]
type Send = Callable[[Message], Awaitable[None]]
type App = Callable[[Message, Receive, Send], Awaitable[None]]

request_id: ContextVar[str | None] = ContextVar("request_id", default=None)
SAFE_ID = re.compile(rb"[A-Za-z0-9_-]{1,64}")
logger = logging.getLogger("orders")


def choose_id(headers: list[tuple[bytes, bytes]], *, trusted: bool) -> str:
    candidates = [v for k, v in headers if k.lower() == b"x-request-id"]
    if trusted and len(candidates) == 1:
        value = candidates[0]
        if SAFE_ID.fullmatch(value):
            return value.decode("ascii")
    return uuid4().hex


class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id.get()
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return json.dumps({
            "event": record.getMessage(),
            "request_id": record.__dict__["request_id"],
        }, sort_keys=True)


def configure_logging() -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(RequestIdFilter())
    handler.setFormatter(JsonFormatter())
    logger.handlers = [handler]
    logger.setLevel(logging.INFO)
    logger.propagate = False


class RequestIdMiddleware:
    def __init__(self, app: App, *, trusted: bool = False) -> None:
        self.app = app
        self.trusted = trusted

    async def __call__(self, scope: Message, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        rid = choose_id(scope.get("headers", []), trusted=self.trusted)
        token = request_id.set(rid)

        async def send_with_id(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = [
                    (k, v) for k, v in message.get("headers", [])
                    if k.lower() != b"x-request-id"
                ]
                headers.append((b"x-request-id", rid.encode("ascii")))
                message = {**message, "headers": headers}
            await send(message)

        try:
            logger.info("request.started")
            await self.app(scope, receive, send_with_id)
            logger.info("request.finished")
        except Exception:
            logger.error("request.failed")
            raise
        finally:
            request_id.reset(token)


def downstream_headers() -> dict[str, str]:
    rid = request_id.get()
    return {} if rid is None else {"X-Request-ID": rid}
