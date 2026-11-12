import asyncio

import httpx


async def catalog(request: httpx.Request) -> httpx.Response:
    await asyncio.sleep(0)  # Give another ready task a turn without a timed delay.
    return httpx.Response(200, json={"name": "Notebook"})


async def main() -> None:
    async with httpx.AsyncClient(transport=httpx.MockTransport(catalog)) as client:
        response = await client.get("https://shop.test/products/7")
        response.raise_for_status()
        print(response.json()["name"])
    print("closed:", client.is_closed)


if __name__ == "__main__":
    asyncio.run(main())
