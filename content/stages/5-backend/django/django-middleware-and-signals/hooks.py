"""A module-level receiver, used to load the same file under two names."""

from django.dispatch import Signal


def on_ping(sender: object, **kwargs: object) -> None:
    CALLS.append("on_ping")


CALLS: list[str] = []


def register(signal: Signal, uid: str | None) -> None:
    signal.connect(on_ping, dispatch_uid=uid)
