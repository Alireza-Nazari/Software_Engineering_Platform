"""Exercise real HTTPX cookie handling with an in-memory transport."""

import httpx


def service(request: httpx.Request) -> httpx.Response:
    print(request.url.path, "cookie:", request.headers.get("Cookie", "none"))
    print("bearer:", request.headers.get("Authorization") == "Bearer demo-token")
    return httpx.Response(
        200,
        headers={"Set-Cookie": "visit=known; Path=/; Secure; HttpOnly"},
        text="ready",
    )


def main() -> None:
    timeout = httpx.Timeout(3.0, connect=1.0, write=2.0, pool=0.5)
    print("timeouts:", timeout.connect, timeout.read, timeout.write, timeout.pool)
    with httpx.Client(
        base_url="https://catalog.example",
        headers={"Authorization": "Bearer demo-token"},
        timeout=timeout,
        transport=httpx.MockTransport(service),
        trust_env=False,
    ) as client:
        for path in ("/first", "/second"):
            response = client.get(path)
            response.raise_for_status()
            print(response.text)
    print("closed:", client.is_closed)


if __name__ == "__main__":
    main()
