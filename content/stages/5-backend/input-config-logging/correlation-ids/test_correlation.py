"""Socket-free boundary checks; run with python3 -B test_correlation.py."""

import asyncio
import io
import json
import logging
import unittest
from uuid import UUID

from correlation import (
    App, JsonFormatter, Message, Receive, RequestIdFilter, RequestIdMiddleware,
    Send, choose_id, downstream_headers, logger, request_id,
)


async def invoke(app: App, headers: list[tuple[bytes, bytes]]) -> list[Message]:
    messages: list[Message] = []

    async def receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: Message) -> None:
        messages.append(message)

    await app({"type": "http", "headers": headers}, receive, send)
    return messages


class CorrelationTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.old_handlers = logger.handlers[:]
        self.old_level = logger.level
        self.old_propagate = logger.propagate
        self.output = io.StringIO()
        handler = logging.StreamHandler(self.output)
        handler.addFilter(RequestIdFilter())
        handler.setFormatter(JsonFormatter())
        logger.handlers = [handler]
        logger.setLevel(logging.INFO)
        logger.propagate = False

    def tearDown(self) -> None:
        logger.handlers = self.old_handlers
        logger.setLevel(self.old_level)
        logger.propagate = self.old_propagate

    def test_accept_valid_trusted_values(self) -> None:
        for value in [b"A_1-z", b"a" * 64, b"-"]:
            self.assertEqual(
                choose_id([(b"X-Request-ID", value)], trusted=True),
                value.decode("ascii"),
            )

    def test_replace_invalid_missing_and_duplicate_values(self) -> None:
        cases = [[], [(b"x-request-id", b"one"), (b"X-Request-ID", b"two")]]
        for value in [b"", b"a" * 65, b"two words", b"a\n", b"a\r\n", b"\xff", b"a,b"]:
            cases.append([(b"x-request-id", value)])
        for headers in cases:
            rid = choose_id(headers, trusted=True)
            self.assertEqual(len(rid), 32)
            self.assertEqual(UUID(hex=rid).version, 4)

    def test_public_value_is_replaced(self) -> None:
        rid = choose_id([(b"x-request-id", b"caller-chosen")], trusted=False)
        self.assertNotEqual(rid, "caller-chosen")
        self.assertEqual(UUID(hex=rid).version, 4)

    async def test_logs_headers_and_parent_restore(self) -> None:
        original: Message = {
            "type": "http.response.start", "status": 200,
            "headers": [(b"X-Request-ID", b"old"), (b"set-cookie", b"a=1"),
                        (b"set-cookie", b"b=2")],
        }

        async def endpoint(scope: Message, receive: Receive, send: Send) -> None:
            self.assertEqual(downstream_headers(), {"X-Request-ID": "req-A"})
            logging.getLogger("orders.payment").info("payment.checked")
            await send(original)
            await send({"type": "http.response.body", "body": b"ok"})

        outer = request_id.set("parent")
        try:
            messages = await invoke(RequestIdMiddleware(endpoint, trusted=True),
                                    [(b"x-request-id", b"req-A")])
            self.assertEqual(request_id.get(), "parent")
        finally:
            request_id.reset(outer)
        self.assertEqual(messages[0]["headers"], [
            (b"set-cookie", b"a=1"), (b"set-cookie", b"b=2"),
            (b"x-request-id", b"req-A"),
        ])
        self.assertEqual(original["headers"][0], (b"X-Request-ID", b"old"))
        rows = [json.loads(line) for line in self.output.getvalue().splitlines()]
        self.assertEqual([r["request_id"] for r in rows], ["req-A"] * 3)
        self.assertEqual(rows[1]["event"], "payment.checked")

    async def test_failure_logs_before_restore_and_reraises(self) -> None:
        async def broken(scope: Message, receive: Receive, send: Send) -> None:
            raise ValueError("broken")

        with self.assertRaisesRegex(ValueError, "broken"):
            await invoke(RequestIdMiddleware(broken, trusted=True),
                         [(b"x-request-id", b"failed-A")])
        row = json.loads(self.output.getvalue().splitlines()[-1])
        self.assertEqual(row, {"event": "request.failed", "request_id": "failed-A"})
        self.assertIsNone(request_id.get())

    async def test_cancellation_restores_in_same_task(self) -> None:
        async def cancelled(scope: Message, receive: Receive, send: Send) -> None:
            raise asyncio.CancelledError

        outer = request_id.set("parent")
        try:
            with self.assertRaises(asyncio.CancelledError):
                await invoke(RequestIdMiddleware(cancelled, trusted=True),
                             [(b"x-request-id", b"cancel-A")])
            self.assertEqual(request_id.get(), "parent")
        finally:
            request_id.reset(outer)

    async def test_overlapping_requests_keep_their_ids(self) -> None:
        ready = asyncio.Event()
        arrived = 0
        observed: list[str | None] = []

        async def endpoint(scope: Message, receive: Receive, send: Send) -> None:
            nonlocal arrived
            before = request_id.get()
            arrived += 1
            if arrived == 2:
                ready.set()
            await ready.wait()
            observed.append(request_id.get())
            self.assertEqual(request_id.get(), before)
            await send({"type": "http.response.start", "status": 200})
            await send({"type": "http.response.body", "body": b"ok"})

        app = RequestIdMiddleware(endpoint, trusted=True)
        first, second = await asyncio.gather(
            invoke(app, [(b"x-request-id", b"A")]),
            invoke(app, [(b"x-request-id", b"B")]),
        )
        self.assertCountEqual(observed, ["A", "B"])
        self.assertEqual(first[0]["headers"], [(b"x-request-id", b"A")])
        self.assertEqual(second[0]["headers"], [(b"x-request-id", b"B")])
        self.assertIsNone(request_id.get())

    async def test_streaming_keeps_context_until_app_returns(self) -> None:
        async def streaming(scope: Message, receive: Receive, send: Send) -> None:
            await send({"type": "http.response.start", "status": 200})
            await send({"type": "http.response.body", "body": b"one", "more_body": True})
            await asyncio.sleep(0)
            self.assertEqual(request_id.get(), "stream-A")
            await send({"type": "http.response.body", "body": b"two"})

        messages = await invoke(RequestIdMiddleware(streaming, trusted=True),
                                [(b"x-request-id", b"stream-A")])
        self.assertEqual(len(messages), 3)
        self.assertIsNone(request_id.get())

    async def test_non_http_is_passed_through(self) -> None:
        seen: list[Message] = []
        scope: Message = {"type": "lifespan"}

        async def app(inner: Message, receive: Receive, send: Send) -> None:
            self.assertIs(inner, scope)
            self.assertIsNone(request_id.get())
            await send({"type": "lifespan.startup.complete"})

        async def receive() -> Message:
            return {"type": "lifespan.startup"}

        async def send(message: Message) -> None:
            seen.append(message)

        await RequestIdMiddleware(app)(scope, receive, send)
        self.assertEqual(seen, [{"type": "lifespan.startup.complete"}])
        self.assertEqual(self.output.getvalue(), "")

    def test_absent_context_and_valid_dash_are_distinct(self) -> None:
        self.assertEqual(downstream_headers(), {})
        logger.info("startup")
        self.assertIsNone(json.loads(self.output.getvalue())["request_id"])
        token = request_id.set("-")
        try:
            self.assertEqual(downstream_headers(), {"X-Request-ID": "-"})
        finally:
            request_id.reset(token)


if __name__ == "__main__":
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(CorrelationTests)
    result = unittest.TestResult()
    suite.run(result)
    for test, detail in result.failures + result.errors:
        print(test, detail)
    if not result.wasSuccessful():
        raise SystemExit(1)
    print(f"{result.testsRun} middleware checks passed")
