"""A synchronous middleware chain with no framework or network dependency."""

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field


@dataclass
class Request:
    user: str | None
    path: str = "/"
    events: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class Response:
    status: int
    body: str


class InputError(ValueError):
    """An expected input error that is safe to translate to a response."""


Handler = Callable[[Request], Response]
Middleware = Callable[[Handler], Handler]


def compose(endpoint: Handler, layers: Sequence[Middleware]) -> Handler:
    handler = endpoint
    for layer in reversed(layers):
        handler = layer(handler)
    return handler


def audit(next_handler: Handler) -> Handler:
    def handle(request: Request) -> Response:
        request.events.append("audit:enter")
        try:
            response = next_handler(request)
            request.events.append(f"audit:status={response.status}")
            return response
        finally:
            request.events.append("audit:exit")
    return handle


def input_errors(next_handler: Handler) -> Handler:
    def handle(request: Request) -> Response:
        try:
            return next_handler(request)
        except InputError:
            request.events.append("input:rejected")
            return Response(400, "invalid input")
    return handle


def require_user(next_handler: Handler) -> Handler:
    def handle(request: Request) -> Response:
        if request.user is None:
            request.events.append("gate:stop")
            return Response(401, "sign in")
        request.events.append("gate:pass")
        return next_handler(request)
    return handle


def endpoint(request: Request) -> Response:
    request.events.append("endpoint")
    if request.path != "/":
        raise InputError("unsupported demo path")
    return Response(200, f"hello {request.user}")


def main() -> None:
    app = compose(endpoint, (audit, input_errors, require_user))
    for request in (Request("Ada"), Request(None), Request("Ada", "/bad")):
        response = app(request)
        print(response.status, response.body)
        print(" -> ".join(request.events))


if __name__ == "__main__":
    main()
