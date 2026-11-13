"""A foreground service skeleton; --once checks startup and shutdown."""

import argparse
import signal
import time
from types import FrameType


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    stopping = False

    def request_stop(signum: int, frame: FrameType | None) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, request_stop)
    signal.signal(signal.SIGINT, request_stop)
    print("ready", flush=True)
    try:
        while not args.once and not stopping:
            time.sleep(0.05)  # Stand-in for waiting for work with a timeout.
    finally:
        print("stopped", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
