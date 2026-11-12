import asyncio
import json

import httpx
import respx


async def quote_or_unavailable(client: httpx.AsyncClient) -> str:
    try:
        response = await client.get("/quote", timeout=2.0)
        response.raise_for_status()
    except (httpx.TimeoutException, httpx.HTTPStatusError):
        return "unavailable"
    payload = response.json()  # Invalid JSON is a separate failure.
    cents = payload["cents"]
    if type(cents) is not int or cents < 0:
        raise ValueError("invalid quote")
    return f"{cents} cents"


async def main() -> None:
    with respx.mock(assert_all_mocked=True, assert_all_called=True) as router:
        route = router.get("https://shipping.example/quote").mock(
            side_effect=[
                httpx.ReadTimeout("simulated"),
                httpx.Response(503, json={"error": "busy"}),
                httpx.Response(200, text="not JSON"),
                httpx.Response(200, json={"cents": -1}),
                httpx.Response(200, json={"cents": 700}),
            ]
        )
        async with httpx.AsyncClient(
            base_url="https://shipping.example", trust_env=False
        ) as client:
            print(await quote_or_unavailable(client))
            print(await quote_or_unavailable(client))
            try:
                await quote_or_unavailable(client)
            except json.JSONDecodeError:
                print("invalid JSON surfaced")
            try:
                await quote_or_unavailable(client)
            except ValueError as exc:
                print("invalid cents surfaced:", exc)
            print(await quote_or_unavailable(client))
        assert route.call_count == 5
        print("calls:", route.call_count)


if __name__ == "__main__":
    asyncio.run(main())
