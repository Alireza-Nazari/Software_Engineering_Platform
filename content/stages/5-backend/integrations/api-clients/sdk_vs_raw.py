"""The same get_product twice, behind the same boundary: SDK versus raw HTTP."""

from collections.abc import Callable
from functools import partial

import httpx

from catalog_client import (PROVIDER_SIDE_FAILURES, CatalogRejected, CatalogUnavailable,
                            InvalidResponse, Product, ProductNotFound, decode_product,
                            validate_sku)
from catalog_sdk import (APIConnectionError, APIDecodeError, APIError, CatalogSDK,
                         NotFoundError)


def provider(request: httpx.Request) -> httpx.Response:
    sku = request.url.path.rsplit("/", 1)[-1]
    if sku == "PEN-1":
        return httpx.Response(200, json={"item_code": "PEN-1", "units_available": 12})
    if sku == "EXTRA-1":    # a 200 with a field we never asked about
        return httpx.Response(200, json={"item_code": "EXTRA-1", "units_available": 3,
                                         "extra": 1})
    if sku == "HTML-1":     # a 200 that is not JSON at all
        return httpx.Response(200, text="<html>Please log in</html>")
    if sku == "OLD-9":
        return httpx.Response(503)
    return httpx.Response(404)


def get_product_sdk(sdk: CatalogSDK, sku: str) -> Product:
    validate_sku(sku)                              # YOURS: the SDK would put any text in a URL
    try:
        item = sdk.products.retrieve(sku)          # SDK: URL, auth header, JSON decoding
    except NotFoundError as exc:                   # YOURS: what a 404 means to callers
        raise ProductNotFound(sku) from exc
    except APIConnectionError as exc:              # YOURS: translate SDK errors
        raise CatalogUnavailable("catalog request failed") from exc
    except APIError as exc:                        # YOURS: status policy
        if 500 <= exc.status <= 599:
            raise CatalogUnavailable("catalog server failed") from exc
        raise CatalogRejected(exc.status) from exc
    except APIDecodeError as exc:                  # YOURS: the SDK's own decode error
        raise InvalidResponse("SDK could not decode the body") from exc
    return decode_product(                         # YOURS: field mapping and validation
        {"item_code": item.item_code, "units_available": item.units_available}, sku)


def get_product_raw(http: httpx.Client, sku: str) -> Product:
    validate_sku(sku)
    try:
        r = http.get(f"products/{sku}", params={"locale": "en-US"})   # YOU: URL and query
    except PROVIDER_SIDE_FAILURES as exc:
        raise CatalogUnavailable("catalog request failed") from exc
    if r.status_code == 404:
        raise ProductNotFound(sku)
    if 500 <= r.status_code <= 599:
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
    for sku in ["PEN-1", "EXTRA-1", "HTML-1", "OLD-9", "NOPE", "../admin"]:
        show(f"{sku} sdk", partial(get_product_sdk, sdk, sku))
        show(f"{sku} raw", partial(get_product_raw, http, sku))
