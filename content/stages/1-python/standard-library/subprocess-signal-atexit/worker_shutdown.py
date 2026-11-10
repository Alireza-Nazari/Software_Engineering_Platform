"""A finite controller demonstration for macOS and Linux; no grandchildren."""

import atexit
import select
import signal
import subprocess
import sys
import time
from types import FrameType


def worker() -> None:
    stopping = False

    def request_stop(signum: int, frame: FrameType | None) -> None:
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, request_stop)
    atexit.register(print, "atexit: goodbye")
    try:
        print("ready", flush=True)  # The handler is installed before this message.
        while not stopping:
            time.sleep(0.01)
    finally:
        print("cleanup: work released")


def controller() -> None:
    with subprocess.Popen(
        [sys.executable, __file__, "--child"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    ) as process:
        assert process.stdout is not None
        try:
            readable, _, _ = select.select([process.stdout], [], [], 5)
            if not readable or process.stdout.readline().strip() != "ready":
                raise RuntimeError("worker did not become ready")
            print("ready")
            process.terminate()
            try:
                output, _ = process.communicate(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                output, _ = process.communicate()
            print(output, end="")
            print("status:", process.returncode)
        finally:
            if process.poll() is None:
                process.kill()
                process.communicate()


if __name__ == "__main__":
    if sys.argv[1:] == ["--child"]:
        worker()
    else:
        controller()
