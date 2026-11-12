import asyncio

import httpx


async def main() -> None:
    calls: list[str] = []

    def catalog(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return httpx.Response(200, text="ready")

    async with httpx.AsyncClient(
        base_url="https://shop.test", transport=httpx.MockTransport(catalog)
    ) as client:
        pending = client.get("/health")  # No request has run yet.
        print("before await:", len(calls))
        print("is coroutine:", asyncio.iscoroutine(pending))
        response = await pending
        response.raise_for_status()
        print("after await:", len(calls), response.text)


if __name__ == "__main__":
    asyncio.run(main())
