import httpx
import respx


def quote(client: httpx.Client, country: str) -> int:
    response = client.get("/quote", params={"country": country}, timeout=2.0)
    response.raise_for_status()
    payload = response.json()
    cents = payload["cents"]
    if type(cents) is not int or cents < 0:
        raise ValueError("invalid quote")
    return cents


with respx.mock(assert_all_mocked=True, assert_all_called=True) as router:
    route = router.get(
        "https://shipping.example/quote", params__eq={"country": "US"}
    ).mock(return_value=httpx.Response(200, json={"cents": 700}))
    with httpx.Client(base_url="https://shipping.example", trust_env=False) as client:
        result = quote(client, "US")
    assert result == 700
    assert route.call_count == 1
    print(result, route.call_count)
