"""Second signal forces exit: the first request restores SIG_DFL."""

import signal
from types import FrameType

stopping = False

def request_stop(signum: int, frame: FrameType | None) -> None:
    global stopping
    stopping = True
    signal.signal(signum, signal.SIG_DFL)  # A second signal now ends the process.

signal.signal(signal.SIGINT, request_stop)
signal.raise_signal(signal.SIGINT)
print("first request recorded:", stopping)
signal.raise_signal(signal.SIGINT)
print("never printed")
