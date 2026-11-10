import signal
from types import FrameType

stopping = False


def request_stop(signum: int, frame: FrameType | None) -> None:
    global stopping
    stopping = True


previous = signal.getsignal(signal.SIGTERM)
assert previous is not None
signal.signal(signal.SIGTERM, request_stop)
try:
    print("before:", stopping)
    signal.raise_signal(signal.SIGTERM)
    print("after:", stopping)
finally:
    signal.signal(signal.SIGTERM, previous)
