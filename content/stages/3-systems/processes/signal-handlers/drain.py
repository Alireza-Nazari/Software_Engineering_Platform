"""Inject a stop request during one job; finish it before closing."""

import signal
from types import FrameType

stopping = False


def request_stop(signum: int, frame: FrameType | None) -> None:
    global stopping
    stopping = True


previous = signal.getsignal(signal.SIGINT)
assert previous is not None
signal.signal(signal.SIGINT, request_stop)
try:
    for job in ("alpha", "beta"):
        if stopping:
            break
        print("start:", job)
        signal.raise_signal(signal.SIGINT)  # Reproducible arrival during work.
        print("finish:", job)
finally:
    print("cleanup")
    signal.signal(signal.SIGINT, previous)
print("stopped")
