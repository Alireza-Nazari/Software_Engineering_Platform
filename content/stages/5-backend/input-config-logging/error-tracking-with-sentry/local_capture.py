"""Inspect real SDK events without sending network requests."""

from collections.abc import Callable

import sentry_sdk
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport
from sentry_sdk.types import Event, Hint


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
        send_default_pii=False,
        include_local_variables=False,
        include_source_context=False,
        release="catalog@1.0.0",
        environment="lesson",
        before_send=before_send,
    )
    return recorder


if __name__ == "__main__":
    recorder = start_local()
    try:
        prices: dict[str, int] = {}
        print(prices["book"])
    except KeyError as error:
        event_id = sentry_sdk.capture_exception(error)
        print("ID assigned:", event_id is not None)
    print("local events:", len(recorder.events))
    print("exception:", recorder.events[0]["exception"]["values"][-1]["type"])
