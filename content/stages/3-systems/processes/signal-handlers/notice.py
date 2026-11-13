"""Send SIGTERM to this process and inspect the recorded request."""

import signal
from types import FrameType

requested: int | None = None


def remember_signal(signum: int, frame: FrameType | None) -> None:
    global requested
    requested = signum


previous = signal.getsignal(signal.SIGTERM)
assert previous is not None
signal.signal(signal.SIGTERM, remember_signal)
try:
    signal.raise_signal(signal.SIGTERM)
    assert requested is not None
    print("request:", signal.Signals(requested).name)
    print("ordinary code still runs")
finally:
    signal.signal(signal.SIGTERM, previous)
