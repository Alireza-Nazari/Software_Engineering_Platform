"""Observe OS defaults in disposable children, never in the parent."""
import signal
import subprocess
import sys

WORKER = """
import signal
import time
for name in ("SIGINT", "SIGTERM", "SIGKILL", "SIGHUP"):
    if name != "SIGKILL":
        signal.signal(getattr(signal, name), signal.SIG_DFL)
try:
    print("ready", flush=True)
    time.sleep(60)
finally:
    print("cleanup", flush=True)
"""

for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGKILL, signal.SIGHUP):
    with subprocess.Popen(
        [sys.executable, "-u", "-c", WORKER],
        stdout=subprocess.PIPE, text=True,
    ) as child:
        try:
            assert child.stdout is not None
            assert child.stdout.readline().strip() == "ready"
            child.send_signal(sig)
            remaining, _ = child.communicate(timeout=5)
            print(f"{sig.name}: returncode={child.returncode}, "
                  f"cleanup={'cleanup' in remaining}")
        finally:
            if child.poll() is None:
                child.kill()
            child.wait()
