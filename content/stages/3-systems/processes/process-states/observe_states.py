"""Run with CPython 3.13 on macOS or Linux, in a terminal."""

import os
import signal
import subprocess
import sys


def main() -> None:
    child_code = """
import os
import signal
import sys

os.kill(os.getpid(), signal.SIGSTOP)
message = sys.stdin.readline()
print("child received:", message.strip())
"""
    child = subprocess.Popen(
        [sys.executable, "-c", child_code],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        _, status = os.waitpid(child.pid, os.WUNTRACED)
        print("stop reported:", os.WIFSTOPPED(status))
        # Continue allows execution; it does not guarantee an immediate CPU turn.
        child.send_signal(signal.SIGCONT)
        output, _ = child.communicate("hello\n", timeout=5)
        print(output, end="")
        print("child completed:", child.returncode == 0)
    finally:
        if child.poll() is None:
            child.kill()
        child.communicate()


if __name__ == "__main__":
    main()
