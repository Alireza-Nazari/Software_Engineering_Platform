"""The same get_product twice, behind the same boundary: SDK versus raw HTTP."""

from collections.abc import Callable

import httpx

from catalog_client import (PROVIDER_SIDE_FAILURES, CatalogRejected, CatalogUnavailable,
                            InvalidResponse, Product, ProductNotFound, decode_product)
from catalog_sdk import APIConnectionError, APIError, CatalogSDK, NotFoundError


def provider(request: httpx.Request) -> httpx.Response:
    sku = request.url.path.rsplit("/", 1)[-1]
    if sku == "PEN-1":
        return httpx.Response(200, json={"item_code": "PEN-1", "units_available": 12})
    if sku == "OLD-9":
        return httpx.Response(503)
    return httpx.Response(404)


def get_product_sdk(sdk: CatalogSDK, sku: str) -> Product:
    try:
        item = sdk.products.retrieve(sku)          # SDK: URL, auth header, JSON decoding
    except NotFoundError as exc:                   # YOURS: what a 404 means to callers
        raise ProductNotFound(sku) from exc
    except APIConnectionError as exc:              # YOURS: translate SDK errors
        raise CatalogUnavailable("catalog request failed") from exc
    except APIError as exc:                        # YOURS: status policy
        if exc.status >= 500:
            raise CatalogUnavailable("catalog server failed") from exc
        raise CatalogRejected(exc.status) from exc
    return decode_product(                         # YOURS: field mapping and validation
        {"item_code": item.item_code, "units_available": item.units_available}, sku)


def get_product_raw(http: httpx.Client, sku: str) -> Product:
    try:
        r = http.get(f"products/{sku}", params={"locale": "en-US"})   # YOU: URL and query
    except PROVIDER_SIDE_FAILURES as exc:
        raise CatalogUnavailable("catalog request failed") from exc
    if r.status_code == 404:
        raise ProductNotFound(sku)
    if r.status_code >= 500:
        raise CatalogUnavailable("catalog server failed")
    if r.status_code != 200:
        raise CatalogRejected(r.status_code)
    try:
        payload: object = r.json()                                    # YOU: JSON decoding
    except ValueError as exc:
        raise InvalidResponse("expected JSON") from exc
    return decode_product(payload, sku)


def show(label: str, call: Callable[[], Product]) -> None:
    try:
        print(label, call())
    except Exception as exc:
        print(label, type(exc).__name__)


with CatalogSDK("demo-only", transport=httpx.MockTransport(provider)) as sdk, \
        httpx.Client(base_url="https://catalog.example/v1/", timeout=2.0,
                     headers={"Authorization": "Bearer demo-only"},
                     transport=httpx.MockTransport(provider)) as http:
    for sku in ["PEN-1", "OLD-9", "NOPE"]:
        show(f"{sku} sdk", lambda sku=sku: get_product_sdk(sdk, sku))
        show(f"{sku} raw", lambda sku=sku: get_product_raw(http, sku))
