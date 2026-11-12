import asyncio

import httpx


async def main() -> None:
    both_started = asyncio.Event()
    started = 0
    completed: list[str] = []

    async def catalog(request: httpx.Request) -> httpx.Response:
        nonlocal started
        started += 1
        if started == 2:
            both_started.set()
        if request.url.path == "/first":
            await both_started.wait()
        completed.append(request.url.path)
        return httpx.Response(200, text=request.url.path)

    async with httpx.AsyncClient(
        base_url="https://shop.test", transport=httpx.MockTransport(catalog)
    ) as client:
        responses = await asyncio.gather(client.get("/first"), client.get("/second"))
        for response in responses:
            response.raise_for_status()
        print("completed:", completed)
        print("returned:", [response.text for response in responses])


if __name__ == "__main__":
    asyncio.run(main())
