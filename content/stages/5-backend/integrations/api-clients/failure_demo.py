"""Simulate each failure at the transport and print the resulting exception class."""

from collections.abc import Callable

import httpx

from catalog_client import CatalogClient


def make_handler(kind: str) -> Callable[[httpx.Request], httpx.Response]:
    def handler(request: httpx.Request) -> httpx.Response:
        if kind == "connect":
            raise httpx.ConnectError("simulated: no route to host", request=request)
        if kind == "503":
            return httpx.Response(503, text="maintenance")
        return httpx.Response(200, text="<html>Please log in</html>")  # 200 with HTML
    return handler


for kind in ["connect", "503", "html"]:
    with httpx.Client(base_url="https://catalog.example/v1/", timeout=2.0,
                      transport=httpx.MockTransport(make_handler(kind))) as http:
        try:
            CatalogClient(http).get_product("PEN-1")
        except Exception as exc:
            cause = type(exc.__cause__).__name__ if exc.__cause__ else "none"
            print(f"{kind:8} -> {type(exc).__name__} (cause: {cause})")
