"""Start the adjacent worker, wait for readiness, then request shutdown."""

from pathlib import Path
import select
import subprocess
import sys

worker = Path(__file__).resolve().with_name("worker.py")
with subprocess.Popen(
    [sys.executable, str(worker)],
    stdin=subprocess.DEVNULL,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
    cwd=worker.parent,
) as child:
    try:
        assert child.stdout is not None
        readable = select.select([child.stdout], [], [], 5)[0]
        if not readable:
            raise TimeoutError("worker did not announce startup")
        ready = child.stdout.readline().strip()
        if ready != "ready":
            raise RuntimeError(f"unexpected startup: {ready!r}")
        print(ready)
        child.terminate()  # On POSIX, send SIGTERM to this child.
        remaining, _ = child.communicate(timeout=5)
        print(remaining, end="")
        print("exit:", child.returncode)
        if child.returncode != 0:
            raise RuntimeError("worker did not shut down cleanly")
    finally:
        if child.poll() is None:
            child.kill()
        child.wait()
