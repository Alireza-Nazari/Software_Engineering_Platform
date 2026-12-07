"""A bounded long-poll handler model. No sockets, HTTP server, or dependencies."""

import asyncio

Event = tuple[int, str]


class Feed:
    def __init__(self) -> None:
        self._events: list[Event] = []
        self._changed = asyncio.Condition()

    def after(self, cursor: int) -> list[Event]:
        return [event for event in self._events if event[0] > cursor]

    async def publish(self, text: str) -> None:
        async with self._changed:
            self._events.append((len(self._events) + 1, text))
            self._changed.notify_all()

    async def poll(self, cursor: int, wait: float) -> list[Event]:
        try:
            async with asyncio.timeout(wait):
                async with self._changed:
                    await self._changed.wait_for(lambda: bool(self.after(cursor)))
                    return self.after(cursor)
        except TimeoutError:
            return []


async def main() -> None:
    feed = Feed()
    cursor = 0
    pending = asyncio.create_task(feed.poll(cursor, wait=5.0))
    await asyncio.sleep(0)  # Let the poll reach its wait before publishing.
    print("pending:", not pending.done())
    await feed.publish("ready")
    lost_reply = await pending
    print("lost reply:", lost_reply)

    # The client never processed that reply, so its cursor is still zero.
    replay = await feed.poll(cursor, wait=5.0)
    for event_id, text in replay:
        print("apply:", event_id, text)
        cursor = event_id

    await feed.publish("collected")  # Arrives between two requests.
    for event_id, text in await feed.poll(cursor, wait=5.0):
        print("apply:", event_id, text)
        cursor = event_id

    print("idle:", await feed.poll(cursor, wait=0.001))
    print("cursor:", cursor)

    pending = asyncio.create_task(feed.poll(cursor, wait=5.0))
    await asyncio.sleep(0)
    pending.cancel()  # Model the caller leaving before the next update.
    try:
        await pending
    except asyncio.CancelledError:
        print("cancelled:", pending.cancelled())


if __name__ == "__main__":
    asyncio.run(main())
