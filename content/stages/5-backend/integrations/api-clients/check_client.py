"""Offline contract checks. Run with python3 -B check_client.py."""

from collections.abc import Callable

import httpx

from catalog_client import (
    CatalogClient,
    CatalogRejected,
    CatalogUnavailable,
    InvalidResponse,
    Product,
    ProductNotFound,
    decode_product,
)


def expect_error(error: type[Exception], action: Callable[[], object]) -> Exception:
    try:
        action()
    except error as exc:
        return exc
    raise AssertionError(f"expected {error.__name__}")


def check_request_and_ownership() -> None:
    requests: list[httpx.Request] = []

    def provider(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return httpx.Response(
            200, json={"item_code": "PEN-1", "units_available": 0, "new_field": 1}
        )

    with httpx.Client(
        base_url="https://catalog.example/v1/",
        headers={"Authorization": "Bearer demo-only"},
        timeout=httpx.Timeout(2.0, connect=1.0),
        transport=httpx.MockTransport(provider),
    ) as http:
        catalog = CatalogClient(http)
        assert catalog.get_product("PEN-1") == Product("PEN-1", 0)
        assert catalog.get_product("PEN-1") == Product("PEN-1", 0)
        assert not http.is_closed
        for sku in ["", "../admin", "https://other.example", "a", "X" * 33, "-PEN"]:
            expect_error(ValueError, lambda: catalog.get_product(sku))
        assert len(requests) == 2
        for request in requests:
            assert request.method == "GET"
            assert str(request.url) == "https://catalog.example/v1/products/PEN-1?locale=en-US"
            assert request.headers["Authorization"] == "Bearer demo-only"
            assert request.extensions["timeout"] == {
                "connect": 1.0, "read": 2.0, "write": 2.0, "pool": 2.0
            }
    assert http.is_closed


def check_statuses() -> None:
    cases: list[tuple[int, type[Exception]]] = [
        (404, ProductNotFound), (401, CatalogRejected), (403, CatalogRejected),
        (429, CatalogRejected), (302, CatalogRejected), (204, CatalogRejected),
        (500, CatalogUnavailable), (503, CatalogUnavailable),
    ]
    for status, error in cases:
        calls = 0

        def provider(request: httpx.Request) -> httpx.Response:
            nonlocal calls
            calls += 1
            return httpx.Response(status, content=b"not JSON")

        with httpx.Client(
            base_url="https://catalog.example/v1/",
            timeout=2.0,
            transport=httpx.MockTransport(provider),
        ) as http:
            exc = expect_error(error, lambda: CatalogClient(http).get_product("PEN-1"))
            if isinstance(exc, CatalogRejected):
                assert exc.status == status
            assert calls == 1


def check_invalid_payloads() -> None:
    bad: list[object] = [
        None, [], {}, {"item_code": "OTHER", "units_available": 12},
        {"item_code": "PEN-1", "units_available": True},
        {"item_code": "PEN-1", "units_available": -1},
        {"item_code": "PEN-1", "units_available": "12"},
        {"item_code": "PEN-1", "units_available": 12.0},
    ]
    for payload in bad:
        expect_error(InvalidResponse, lambda: decode_product(payload, "PEN-1"))

    def provider(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"not JSON")

    with httpx.Client(
        base_url="https://catalog.example/v1/",
        timeout=2.0,
        transport=httpx.MockTransport(provider),
    ) as http:
        expect_error(InvalidResponse, lambda: CatalogClient(http).get_product("PEN-1"))


def check_network_failure() -> None:
    for error in [httpx.ConnectError, httpx.ReadTimeout]:
        calls = 0

        def provider(request: httpx.Request) -> httpx.Response:
            nonlocal calls
            calls += 1
            raise error("simulated failure", request=request)

        with httpx.Client(
            base_url="https://catalog.example/v1/",
            timeout=2.0,
            transport=httpx.MockTransport(provider),
        ) as http:
            exc = expect_error(
                CatalogUnavailable, lambda: CatalogClient(http).get_product("PEN-1")
            )
            assert isinstance(exc.__cause__, error)
            assert calls == 1


    # Our own bad URL or request is a programming error, not a supplier outage.
    for bug in [httpx.UnsupportedProtocol, httpx.LocalProtocolError]:
        def provider(request: httpx.Request) -> httpx.Response:
            raise bug("simulated caller bug", request=request)

        with httpx.Client(
            base_url="https://catalog.example/v1/",
            timeout=2.0,
            transport=httpx.MockTransport(provider),
        ) as http:
            expect_error(bug, lambda: CatalogClient(http).get_product("PEN-1"))


if __name__ == "__main__":
    checks = [check_request_and_ownership, check_statuses,
              check_invalid_payloads, check_network_failure]
    for check in checks:
        check()
    print(f"{len(checks)} client check groups passed")
