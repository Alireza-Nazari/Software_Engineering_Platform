import asyncio

import httpx


async def stock(client: httpx.AsyncClient, product_id: int) -> str:
    try:
        response = await client.get(f"/stock/{product_id}")
        response.raise_for_status()
    except httpx.HTTPStatusError as error:
        return f"{product_id}: HTTP {error.response.status_code}"
    except httpx.RequestError:
        return f"{product_id}: connection unavailable"

    data: object = response.json()
    if not isinstance(data, dict) or type(data.get("available")) is not bool:
        raise ValueError("Expected a JSON object with a boolean 'available'")
    return f"{product_id}: {'in stock' if data['available'] else 'sold out'}"


async def catalog(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/stock/8":
        return httpx.Response(503, json={"error": "maintenance"})
    if request.url.path == "/stock/9":
        raise httpx.ConnectError("Offline fixture", request=request)
    return httpx.Response(200, json={"available": True})


async def main() -> None:
    async with httpx.AsyncClient(
        base_url="https://shop.test",
        timeout=5.0,
        transport=httpx.MockTransport(catalog),
    ) as client:
        # The group finishes or cancels and awaits its tasks before the client closes.
        async with asyncio.TaskGroup() as group:
            jobs = [group.create_task(stock(client, item)) for item in (7, 8, 9)]
        for job in jobs:
            print(job.result())


if __name__ == "__main__":
    asyncio.run(main())
