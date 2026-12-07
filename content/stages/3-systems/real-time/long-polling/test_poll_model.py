"""Regression cases for the lesson's in-memory waiting model; no networking."""

import asyncio
import unittest

from poll_model import Feed


class FeedTests(unittest.IsolatedAsyncioTestCase):
    async def test_retained_read_and_replay(self) -> None:
        feed = Feed()
        await feed.publish("ready")
        first = await asyncio.wait_for(feed.poll(0, 5.0), timeout=1.0)
        self.assertEqual(first, [(1, "ready")])
        first.clear()  # A caller cannot erase retained history through its result.
        self.assertEqual(await feed.poll(0, 5.0), [(1, "ready")])

    async def test_publish_wakes_a_pending_reader(self) -> None:
        feed = Feed()
        reader = asyncio.create_task(feed.poll(0, 5.0))
        await asyncio.sleep(0)
        self.assertFalse(reader.done())
        await asyncio.wait_for(feed.publish("ready"), timeout=1.0)
        self.assertEqual(
            await asyncio.wait_for(reader, timeout=1.0), [(1, "ready")]
        )

    async def test_readers_do_not_consume_each_others_history(self) -> None:
        feed = Feed()
        readers = [asyncio.create_task(feed.poll(0, 5.0)) for _ in range(2)]
        await asyncio.sleep(0)
        await feed.publish("ready")
        results = await asyncio.wait_for(asyncio.gather(*readers), timeout=1.0)
        self.assertEqual(results, [[(1, "ready")], [(1, "ready")]])

    async def test_notification_without_data_keeps_waiting(self) -> None:
        feed = Feed()
        reader = asyncio.create_task(feed.poll(0, 5.0))
        await asyncio.sleep(0)
        # Deliberately inspect the condition to inject a wakeup without data.
        async with feed._changed:
            feed._changed.notify_all()
        await asyncio.sleep(0)
        self.assertFalse(reader.done())
        await feed.publish("ready")
        self.assertEqual(
            await asyncio.wait_for(reader, timeout=1.0), [(1, "ready")]
        )

    async def test_idle_deadline_then_retry(self) -> None:
        feed = Feed()
        self.assertEqual(
            await asyncio.wait_for(feed.poll(0, 0.001), timeout=1.0), []
        )
        await feed.publish("ready")
        self.assertEqual(await feed.poll(0, 5.0), [(1, "ready")])

    async def test_cancellation_releases_the_lock(self) -> None:
        feed = Feed()
        reader = asyncio.create_task(feed.poll(0, 5.0))
        await asyncio.sleep(0)
        reader.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await reader
        await asyncio.wait_for(feed.publish("ready"), timeout=1.0)
        self.assertEqual(await feed.poll(0, 5.0), [(1, "ready")])

    async def test_event_between_polls_is_retained(self) -> None:
        feed = Feed()
        await feed.publish("ready")
        self.assertEqual(await feed.poll(0, 5.0), [(1, "ready")])
        await feed.publish("collected")
        self.assertEqual(await feed.poll(1, 5.0), [(2, "collected")])


if __name__ == "__main__":
    unittest.main()
