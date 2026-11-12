"""Application boundary for the fictional Catalog v1 API; no I/O at import."""

from dataclasses import dataclass
import re

import httpx


class CatalogError(Exception):
    """Base class for expected catalog integration failures."""


class ProductNotFound(CatalogError):
    pass


class CatalogUnavailable(CatalogError):
    pass


class CatalogRejected(CatalogError):
    def __init__(self, status: int) -> None:
        self.status = status
        super().__init__(f"catalog returned HTTP {status}")


class InvalidResponse(CatalogError):
    pass


@dataclass(frozen=True)
class Product:
    sku: str
    stock: int


def decode_product(payload: object, expected_sku: str) -> Product:
    if not isinstance(payload, dict):
        raise InvalidResponse("expected an object")
    sku: object = payload.get("item_code")
    stock: object = payload.get("units_available")
    if not isinstance(sku, str) or sku != expected_sku:
        raise InvalidResponse("unexpected item_code")
    # bool is an int subclass; inventory must be an actual integer.
    if type(stock) is not int or stock < 0:
        raise InvalidResponse("units_available must be a nonnegative integer")
    return Product(sku=sku, stock=stock)


def validate_sku(sku: str) -> None:
    """Step 1 of every lookup: reject a bad identifier before any request exists."""
    if re.fullmatch(r"[A-Z0-9][A-Z0-9-]{0,31}", sku) is None:
        raise ValueError("sku must be 1-32 uppercase letters, digits or hyphens")


# Failures that mean "no answer from the supplier". LocalProtocolError and
# UnsupportedProtocol are our own bad request or URL, so they are NOT listed.
PROVIDER_SIDE_FAILURES = (
    httpx.TimeoutException, httpx.NetworkError, httpx.RemoteProtocolError, httpx.ProxyError,
)


class CatalogClient:
    """Borrows an HTTP client. Its creator owns configuration and closing."""

    def __init__(self, http: httpx.Client) -> None:
        self._http = http

    def get_product(self, sku: str) -> Product:
        validate_sku(sku)
        try:
            response = self._http.get(
                f"products/{sku}", params={"locale": "en-US"}
            )
        except PROVIDER_SIDE_FAILURES as exc:
            raise CatalogUnavailable("catalog request failed") from exc

        if response.status_code == 404:
            raise ProductNotFound(sku)
        if 500 <= response.status_code <= 599:
            raise CatalogUnavailable("catalog server failed")
        if response.status_code != 200:
            raise CatalogRejected(response.status_code)
        try:
            payload: object = response.json()
        except ValueError as exc:
            raise InvalidResponse("expected JSON") from exc
        return decode_product(payload, sku)


if __name__ == "__main__":
    print(decode_product({"item_code": "PEN-1", "units_available": 12}, "PEN-1"))
