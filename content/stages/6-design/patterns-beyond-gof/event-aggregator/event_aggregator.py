"""A synchronous, single-threaded Event Aggregator for the lesson."""

from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class Event:
    topic: str
    document_id: str


type Handler = Callable[[Event], None]
type Cancel = Callable[[], None]


class EventAggregator:
    def __init__(self) -> None:
        self._handlers: dict[str, dict[int, Handler]] = {}
        self._next_token = 0

    def subscribe(self, topic: str, handler: Handler) -> Cancel:
        token = self._next_token
        self._next_token += 1
        self._handlers.setdefault(topic, {})[token] = handler

        def cancel() -> None:
            bucket = self._handlers.get(topic)
            if bucket is not None:
                bucket.pop(token, None)
                if not bucket:
                    del self._handlers[topic]

        return cancel

    def publish(self, event: Event) -> None:
        # Freeze membership for this publication, not the handlers' state.
        snapshot = tuple(self._handlers.get(event.topic, {}).values())
        for handler in snapshot:
            handler(event)


def demo() -> None:
    events = EventAggregator()

    def preview(event: Event) -> None:
        print("preview:", event.document_id)

    def history(event: Event) -> None:
        print("history:", event.document_id)

    def selection(event: Event) -> None:
        print("selection:", event.document_id)

    cancel_preview = events.subscribe("saved", preview)
    events.subscribe("saved", history)
    events.subscribe("selected", selection)
    events.publish(Event("saved", "notes.txt"))
    cancel_preview()
    cancel_preview()
    events.publish(Event("saved", "plan.txt"))
    events.publish(Event("selected", "plan.txt"))


if __name__ == "__main__":
    demo()
