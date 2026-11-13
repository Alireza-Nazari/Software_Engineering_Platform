"""Inspect real SDK events without sending network requests."""

from collections.abc import Callable
from typing import Any

import sentry_sdk
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport
from sentry_sdk.types import Event, Hint


# Every collection category is set explicitly, so no permissive default applies.
SAFE_COLLECTION: dict[str, Any] = {
    "user_info": False,
    "cookies": {"mode": "off"},
    "http_headers": {"request": {"mode": "off"}},
    "http_bodies": [],
    "url_query_params": {"mode": "off"},
    "database_query_data": False,
    "queues": False,
    "stack_frame_variables": False,
    "frame_context_lines": 0,
}


class MemoryTransport(Transport):
    def __init__(self) -> None:
        super().__init__()
        self.events: list[Event] = []

    def capture_envelope(self, envelope: Envelope) -> None:
        for item in envelope.items:
            if item.headers.get("type") == "event":
                event = item.get_event()
                if event is not None:
                    self.events.append(event)


def start_local(
    before_send: Callable[[Event, Hint], Event | None] | None = None,
) -> MemoryTransport:
    recorder = MemoryTransport()
    sentry_sdk.init(
        dsn="https://public@example.invalid/1",
        transport=recorder,
        default_integrations=False,
        auto_enabling_integrations=False,
        data_collection=SAFE_COLLECTION,
        release="catalog@1.0.0",
        environment="lesson",
        before_send=before_send,
    )
    return recorder


def lookup_price(prices: dict[str, int], item: str) -> int:
    sentry_sdk.add_breadcrumb(category="catalog", message="price lookup started")
    return prices[item]


if __name__ == "__main__":
    recorder = start_local()
    sentry_sdk.set_tag("feature", "catalog")
    try:
        lookup_price({}, "book")
    except KeyError as error:
        event_id = sentry_sdk.capture_exception(error)
        print("ID assigned:", event_id is not None)
    print("local events:", len(recorder.events))
    event = recorder.events[0]
    last = event["exception"]["values"][-1]
    print("exception:", last["type"], repr(last["value"]))
    for frame in last["stacktrace"]["frames"]:
        print("frame:", frame["function"], "line", frame["lineno"])
    print("tags:", event["tags"])
    print("contexts:", sorted(event["contexts"]))
    print("release:", event["release"], "| environment:", event["environment"])
    for crumb in event["breadcrumbs"]["values"]:
        print("breadcrumb:", crumb["category"], "-", crumb["message"])
