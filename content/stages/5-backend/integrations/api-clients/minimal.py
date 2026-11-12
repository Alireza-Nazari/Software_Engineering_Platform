"""One raw HTTP request with an in-process response, never a socket."""

import httpx


def provider(request: httpx.Request) -> httpx.Response:
    print(request.method, request.url.path)
    return httpx.Response(200, json={"item_code": "PEN-1", "units_available": 12})


with httpx.Client(
    base_url="https://catalog.example/v1/",
    timeout=2.0,
    transport=httpx.MockTransport(provider),
) as http:
    response = http.get("products/PEN-1")
    response.raise_for_status()
    payload: object = response.json()
    print(payload)
