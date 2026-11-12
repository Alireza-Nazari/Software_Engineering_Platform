"""Bounded retries for a fictional, read-only quote API; no live requests in main."""

import asyncio
import random

import httpx


MIN_ATTEMPT_S = 0.1  # Less time than this cannot produce a useful answer.


class RetryExhausted(Exception):
    """All permitted attempts failed."""


async def get_quote(
    client: httpx.AsyncClient,
    *,
    total: float = 2.0,
    max_attempts: int = 3,
    rng: random.Random | None = None,
) -> httpx.Response:
    if total <= 0 or max_attempts < 1:
        raise ValueError("positive total and at least one attempt required")
    rng = random.Random() if rng is None else rng
    loop = asyncio.get_running_loop()
    deadline = loop.time() + total
    last_error: Exception | None = None
    timeout = httpx.Timeout(0.3, connect=0.2, pool=0.1)

    async with asyncio.timeout_at(deadline):
        for attempt in range(1, max_attempts + 1):
            remaining = deadline - loop.time()
            if remaining <= 0:
                raise TimeoutError("operation deadline reached")
            try:
                # This limit covers the whole attempt, including all HTTP phases.
                async with asyncio.timeout(min(0.6, remaining)):
                    response = await client.get(
                        "https://quotes.example/quote", timeout=timeout
                    )
                response.raise_for_status()
                return response
            except httpx.HTTPStatusError as exc:
                # This fictional provider permits retrying 503 without a hint.
                if exc.response.status_code != 503 or "Retry-After" in exc.response.headers:
                    raise
                await exc.response.aclose()
                last_error = exc
            except (
                TimeoutError,
                httpx.ConnectError,
                httpx.ConnectTimeout,
                httpx.ReadTimeout,
                httpx.ReadError,
            ) as exc:
                last_error = exc

            if attempt == max_attempts:
                raise RetryExhausted("attempt limit reached") from last_error
            delay = rng.uniform(0.0, min(0.5, 0.2 * 2 ** (attempt - 1)))
            if delay + MIN_ATTEMPT_S >= deadline - loop.time():
                raise TimeoutError("too little time left for another attempt") from last_error
            await asyncio.sleep(delay)

    raise AssertionError("unreachable after a positive attempt limit")


async def main() -> None:
    calls = 0

    async def provider(request: httpx.Request) -> httpx.Response:
        nonlocal calls
        calls += 1
        if calls == 1:
            raise httpx.ReadTimeout("scripted missing reply", request=request)
        if calls == 2:
            return httpx.Response(503)
        return httpx.Response(200, json={"price_cents": 1250})

    transport = httpx.MockTransport(provider)
    async with httpx.AsyncClient(transport=transport, timeout=0.3) as client:
        response = await get_quote(client, rng=random.Random(1))
    print("attempts:", calls)
    print("status:", response.status_code)
    print("price_cents:", response.json()["price_cents"])


if __name__ == "__main__":
    asyncio.run(main())
