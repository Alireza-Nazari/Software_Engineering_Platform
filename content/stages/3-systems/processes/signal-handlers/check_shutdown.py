"""Verify actual POSIX delivery without racing handler installation."""

import os
import selectors
import signal
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory


def wait_ready(child: subprocess.Popen[bytes], timeout: float = 5) -> None:
    """Bound the whole readiness message, including a missing newline."""
    assert child.stdout is not None
    deadline = time.monotonic() + timeout
    with selectors.DefaultSelector() as selector:
        selector.register(child.stdout, selectors.EVENT_READ)
        for expected in b"READY\n":
            remaining = deadline - time.monotonic()
            if remaining <= 0 or not selector.select(timeout=remaining):
                raise TimeoutError("worker did not become ready")
            # Read only a ready byte; readline() could wait forever for a newline.
            received = os.read(child.stdout.fileno(), 1)
            if received != bytes([expected]):
                raise AssertionError(f"invalid readiness byte: {received!r}")


def check(signum: signal.Signals, folder: Path) -> None:
    worker = Path(__file__).with_name("worker.py")
    journal = folder / f"{signum.name}.txt"
    with subprocess.Popen(
        [sys.executable, "-I", "-u", str(worker), str(journal)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    ) as child:
        try:
            wait_ready(child)
            child.send_signal(signum)
            output, errors = child.communicate(timeout=5)
            assert child.returncode == 0, (child.returncode, errors)
            assert errors == b"", errors
            assert output == b"STOPPED\n", output
            lines = journal.read_text(encoding="utf-8").splitlines()
            assert lines[-1] == "closed", lines
            assert lines.count("closed") == 1, lines
            assert all(line == "sample" for line in lines[:-1]), lines
            print(f"{signum.name}: status=0, journal closed once")
        finally:
            if child.poll() is None:
                child.kill()
            child.communicate(timeout=5)


def main() -> None:
    # Keep all temporary output beside these lesson files.
    with TemporaryDirectory(dir=Path(__file__).parent) as folder:
        for signum in (signal.SIGINT, signal.SIGTERM):
            check(signum, Path(folder))


if __name__ == "__main__":
    main()
