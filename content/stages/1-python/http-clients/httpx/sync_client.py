import httpx


def catalog(request: httpx.Request) -> httpx.Response:
    print(request.method, request.url.path)
    return httpx.Response(200, json={"name": "Notebook"})


with httpx.Client(transport=httpx.MockTransport(catalog)) as client:
    response = client.get("https://shop.test/products/7")
    response.raise_for_status()
    print(response.json()["name"])

print("closed:", client.is_closed)
