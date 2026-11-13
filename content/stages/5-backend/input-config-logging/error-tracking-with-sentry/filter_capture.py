import sentry_sdk
from sentry_sdk.types import Event, Hint

from local_capture import start_local


def before_send(event: Event, hint: Hint) -> Event | None:
    if event.get("tags", {}).get("diagnostic") == "drop":
        return None
    event.pop("request", None)
    event.pop("user", None)
    event.pop("extra", None)
    return event


if __name__ == "__main__":
    recorder = start_local(before_send=before_send)
    for diagnostic in ("keep", "drop"):
        with sentry_sdk.isolation_scope() as scope:
            scope.set_tag("diagnostic", diagnostic)
            scope.set_user({"email": "fake@example.invalid"})
            scope.set_extra("form", {"note": "synthetic private text"})
            sentry_sdk.capture_message("synthetic diagnostic", level="error")
    print("kept:", len(recorder.events))
    print("user present:", "user" in recorder.events[0])
    print("extra present:", "extra" in recorder.events[0])
