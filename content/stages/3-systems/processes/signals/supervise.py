"""A local demonstration, not a general process supervisor."""
import signal
import subprocess
import sys
import time
from pathlib import Path
from types import FrameType

stopping = False


def request_stop(signum: int, frame: FrameType | None) -> None:
    global stopping
    stopping = True


def worker(mode: str) -> None:
    if mode == "cooperative":
        signal.signal(signal.SIGTERM, request_stop)
    else:
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
    print("ready", flush=True)
    while not stopping:
        time.sleep(0.01)
    print("cleanup", flush=True)


def supervise(mode: str) -> None:
    with subprocess.Popen(
        [sys.executable, "-u", str(Path(__file__).resolve()), mode],
        stdout=subprocess.PIPE, text=True,
    ) as child:
        try:
            assert child.stdout is not None
            assert child.stdout.readline().strip() == "ready"
            child.terminate()  # SIGTERM on macOS and Linux.
            escalated = False
            try:
                remaining, _ = child.communicate(timeout=2)
            except subprocess.TimeoutExpired:
                escalated = True
                child.kill()  # SIGKILL on macOS and Linux.
                remaining, _ = child.communicate(timeout=5)
            print(f"{mode}: escalated={escalated}, "
                  f"returncode={child.returncode}, "
                  f"cleanup={'cleanup' in remaining}")
        finally:
            if child.poll() is None:
                child.kill()
            child.wait()


if __name__ == "__main__":
    if len(sys.argv) == 2:
        worker(sys.argv[1])
    else:
        supervise("cooperative")
        supervise("ignore-term")
