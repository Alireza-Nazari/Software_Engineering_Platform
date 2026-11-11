"""Demonstrate duplicate registrations with real Django Signal objects."""

from django.dispatch import Signal


def install(signal: Signal, calls: list[str], uid: str | None) -> None:
    def receiver(sender: object, **kwargs: object) -> None:
        calls.append("receiver")

    # This local function needs a strong reference to survive install().
    signal.connect(receiver, weak=False, dispatch_uid=uid)


def main() -> None:
    for uid in (None, "lesson.receiver"):
        signal = Signal()
        calls: list[str] = []
        install(signal, calls, uid)
        install(signal, calls, uid)
        signal.send(sender=main)
        print("uid:", uid, "calls:", len(calls))
        signal.send(sender=main)
        print("after another send:", len(calls))


if __name__ == "__main__":
    main()
