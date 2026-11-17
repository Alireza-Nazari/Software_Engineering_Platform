"""Demonstrate a new POSIX session without leaving a process behind."""

import os
import subprocess
import sys

child_code = """
import os
import sys
print("session leader:", os.getsid(0) == os.getpid())
print("group leader:", os.getpgrp() == os.getpid())
print("parent unchanged:", os.getppid() == int(sys.argv[1]))
"""

result = subprocess.run(
    [sys.executable, "-c", child_code, str(os.getpid())],
    start_new_session=True,
    stdin=subprocess.DEVNULL,
    capture_output=True,
    text=True,
    check=True,
    timeout=5,
)
print(result.stdout, end="")
print("exit:", result.returncode)
