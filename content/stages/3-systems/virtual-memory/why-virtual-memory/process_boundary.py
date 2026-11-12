"""Demonstrate private process state and explicit result transfer."""

import subprocess
import sys

counter = 10
child_code = """
import sys
counter = int(sys.argv[1])
counter += 1
print(counter)
"""
result = subprocess.run(
    [sys.executable, "-I", "-c", child_code, str(counter)],
    capture_output=True,
    text=True,
    check=True,
)
print("child:", result.stdout.strip())
print("parent:", counter)
