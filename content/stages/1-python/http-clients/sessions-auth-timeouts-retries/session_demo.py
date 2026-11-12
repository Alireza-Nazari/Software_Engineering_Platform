"""Inspect session defaults and Basic authentication without sending a request."""

from requests import Request, Session


def main() -> None:
    with Session() as session:
        session.trust_env = False  # Isolate the demo from local credentials/proxies.
        session.headers.update({"X-Client": "catalog-reader"})
        session.auth = ("demo-user", "not-a-secret")
        session.cookies.set("visit", "first", domain="catalog.example", path="/")
        for headers in ({"X-Client": "one-call"}, {}):
            request = session.prepare_request(
                Request("GET", "https://catalog.example/items", headers=headers)
            )
            print(request.headers["X-Client"], request.headers["Cookie"])
            print("Basic auth:", request.headers["Authorization"].startswith("Basic "))
        print("session default:", session.headers["X-Client"])


if __name__ == "__main__":
    main()
