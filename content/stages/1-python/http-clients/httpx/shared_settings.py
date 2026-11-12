import httpx


def catalog(request: httpx.Request) -> httpx.Response:
    print(request.url.path, request.url.params["currency"])
    print(request.headers["x-app"])
    return httpx.Response(200, json={"price": 4})


with httpx.Client(
    base_url="https://shop.test/api/",
    headers={"X-App": "stock-report"},
    timeout=5.0,
    transport=httpx.MockTransport(catalog),
) as client:
    for product_id in (7, 8):
        response = client.get(f"products/{product_id}", params={"currency": "USD"})
        response.raise_for_status()
        print(response.json()["price"])
