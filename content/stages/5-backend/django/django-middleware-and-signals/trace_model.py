"""A small Python model of middleware nesting, runnable without Django."""
from collections.abc import Callable

Handler = Callable[[str], str]


def layer(name: str, get_response: Handler) -> Handler:
    def handle(request: str) -> str:
        print(name, "before")
        response = get_response(request)
        print(name, "after")
        return response

    return handle


def view(request: str) -> str:
    print("view", request)
    return "OK"


handler = layer("A", layer("B", view))
print(handler("/notes/"))
