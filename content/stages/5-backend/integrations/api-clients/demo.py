"""Wire the catalog boundary to a deterministic, offline provider."""

import httpx

from catalog_client import CatalogClient, ProductNotFound


def provider(request: httpx.Request) -> httpx.Response:
    assert request.method == "GET"
    assert request.headers["Authorization"] == "Bearer demo-only"
    assert request.url.params["locale"] == "en-US"
    if request.url.path == "/v1/products/PEN-1":
        return httpx.Response(
            200, json={"item_code": "PEN-1", "units_available": 12, "extra": "ignored"}
        )
    return httpx.Response(404, json={"error": "missing"})


with httpx.Client(
    base_url="https://catalog.example/v1/",
    headers={"Authorization": "Bearer demo-only"},
    timeout=httpx.Timeout(2.0, connect=1.0),
    follow_redirects=False,
    transport=httpx.MockTransport(provider),
) as http:
    catalog = CatalogClient(http)
    product = catalog.get_product("PEN-1")
    print(f"{product.sku}: {product.stock} available")
    try:
        catalog.get_product("MISSING")
    except ProductNotFound:
        print("Product missing")
    print("Open inside:", not http.is_closed)
print("Closed after:", http.is_closed)
