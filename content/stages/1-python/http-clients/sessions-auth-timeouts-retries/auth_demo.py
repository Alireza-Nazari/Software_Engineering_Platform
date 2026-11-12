"""Basic and host-scoped bearer auth in Requests and HTTPX, without any network."""

from collections.abc import Generator
from urllib.parse import urlparse

import httpx
import requests
from requests.auth import AuthBase


class HostBearer(AuthBase):
    """Requests: attach the token only to one host."""

    def __init__(self, token: str, host: str) -> None:
        self.token, self.host = token, host

    def __call__(self, r: requests.PreparedRequest) -> requests.PreparedRequest:
        if urlparse(r.url or "").hostname == self.host:
            r.headers["Authorization"] = f"Bearer {self.token}"
        return r


class HostBearerHttpx(httpx.Auth):
    """HTTPX: the same rule, written as an auth flow."""

    def __init__(self, token: str, host: str) -> None:
        self.token, self.host = token, host

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        if request.url.host == self.host:
            request.headers["Authorization"] = f"Bearer {self.token}"
        yield request


def requests_side() -> None:
    session = requests.Session()
    session.trust_env = False
    session.auth = HostBearer("demo-token", "catalog.example")
    for url in ("https://catalog.example/items", "https://other.example/items"):
        prepared = session.prepare_request(requests.Request("GET", url))
        print("requests", urlparse(url).hostname, "->", "Authorization" in prepared.headers)
    basic = requests.Request("GET", "https://catalog.example/", auth=("demo-user", "not-a-secret"))
    print("requests Basic:", basic.prepare().headers["Authorization"][:5])
    print("requests strips on cross-origin redirect:",
          session.should_strip_auth(  # type: ignore[no-untyped-call]
              "https://catalog.example/a", "https://other.example/b"))
    session.close()


def httpx_side() -> None:
    def service(request: httpx.Request) -> httpx.Response:
        sent = "Authorization" in request.headers
        print("httpx", request.url.host, request.url.path, "->", sent)
        if request.url.path == "/redirect":
            return httpx.Response(302, headers={"Location": "https://other.example/landing"})
        return httpx.Response(200)

    with httpx.Client(
        transport=httpx.MockTransport(service),
        headers={"Authorization": "Bearer demo-token"},
        trust_env=False,
    ) as client:
        client.get("https://other.example/direct")          # direct call: header IS sent
        client.get("https://catalog.example/redirect", follow_redirects=True)
    basic = httpx.BasicAuth("demo-user", "not-a-secret")
    request = httpx.Request("GET", "https://catalog.example/")
    next(basic.auth_flow(request))
    print("httpx Basic:", request.headers["Authorization"][:5])
    scoped = httpx.Request("GET", "https://other.example/")
    next(HostBearerHttpx("demo-token", "catalog.example").auth_flow(scoped))
    print("httpx scoped to other host:", "Authorization" in scoped.headers)


if __name__ == "__main__":
    requests_side()
    httpx_side()
