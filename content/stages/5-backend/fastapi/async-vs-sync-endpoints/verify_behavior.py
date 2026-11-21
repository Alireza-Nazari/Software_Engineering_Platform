"""Regression checks for the actual app, using gates instead of latency thresholds.

Run with the laboratory's pinned Python dependencies: python -B verify_behavior.py.
"""

import asyncio
import threading
from unittest.mock import patch

from anyio import CapacityLimiter
from httpx import ASGITransport, AsyncClient

import mixed_demo


async def check_mixed_app() -> None:
    loop = asyncio.get_running_loop()
    loop_thread = threading.get_ident()
    entered = asyncio.Event()
    release = threading.Event()
    calls: list[str] = []
    limiter = CapacityLimiter(1)

    def gated_quote(item: str) -> tuple[int, int]:
        assert threading.get_ident() != loop_thread, "SDK ran on the loop"
        loop.call_soon_threadsafe(entered.set)
        if not release.wait(timeout=5):
            raise TimeoutError("Test driver did not release the SDK")
        calls.append(item)
        return 2500, threading.get_ident()

    app = mixed_demo.make_app(loop_thread, limiter)

    @app.get("/ping")
    async def ping() -> dict[str, bool]:
        return {"ok": True}

    with patch.object(mixed_demo, "legacy_quote", gated_quote):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://lesson"
        ) as client:
            requests = [asyncio.create_task(client.get("/quote"))]
            try:
                async with asyncio.timeout(5):
                    await entered.wait()
                    requests.append(asyncio.create_task(client.get("/quote")))
                    while limiter.statistics().tasks_waiting != 1:
                        await asyncio.sleep(0)
                    response = await client.get("/ping")
                    assert response.status_code == 200
                    assert response.json() == {"ok": True}
                    assert not any(request.done() for request in requests)
                    assert limiter.borrowed_tokens == 1
                    assert calls == []
            finally:
                release.set()
                responses = await asyncio.gather(*requests)
            assert calls == ["book", "book"]
            assert limiter.borrowed_tokens == 0
            for response in responses:
                assert response.status_code == 200
                assert response.json() == {
                    "label": "BOOK", "cents": 2500, "offloaded": True
                }

    def failed_quote(item: str) -> tuple[int, int]:
        raise LookupError(item)

    with patch.object(mixed_demo, "legacy_quote", failed_quote):
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://lesson"
        ) as client:
            try:
                await client.get("/quote")
            except LookupError as error:
                assert str(error) == "book"
            else:
                raise AssertionError("Worker error was swallowed")
    assert limiter.borrowed_tokens == 0


if __name__ == "__main__":
    asyncio.run(check_mixed_app())
    print("PASS: ping progresses, shared admission, responses, exception cleanup")
