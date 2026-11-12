"""Reproduce a misleading parser error, then classify the status first."""

import httpx


def provider(request: httpx.Request) -> httpx.Response:
    return httpx.Response(401, json={"error": "invalid credential"})


with httpx.Client(transport=httpx.MockTransport(provider), timeout=2.0) as http:
    response = http.get("https://catalog.example/v1/products/PEN-1")
    try:
        print(response.json()["units_available"])  # BUG: assumes a success body.
    except KeyError:
        print("Bug: KeyError hides the failed request")
    print("Observed status:", response.status_code)
    try:
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        print("Correct category: HTTP", exc.response.status_code)
