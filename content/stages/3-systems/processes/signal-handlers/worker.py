"""Record sample lines until SIGINT or SIGTERM requests shutdown."""

import signal
import sys
import time
from pathlib import Path
from types import FrameType


def main(path: Path) -> None:
    stopping = False

    def request_stop(signum: int, frame: FrameType | None) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGINT, request_stop)
    signal.signal(signal.SIGTERM, request_stop)
    with path.open("x", encoding="utf-8") as journal:
        try:
            print("READY", flush=True)
            while not stopping:
                journal.write("sample\n")
                time.sleep(0.05)
        finally:
            journal.write("closed\n")
    print("STOPPED", flush=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3 worker.py NEW_JOURNAL_PATH")
    main(Path(sys.argv[1]))
