"""Check the documented greeting using only Python's standard library."""

from pathlib import Path
import subprocess
import sys

script = Path(__file__).with_name("hello.py")
result = subprocess.run(
    [sys.executable, str(script)], check=True, capture_output=True, text=True
)
assert result.stdout == "Hello, teammate!\n", "Greeting differs from the README"
print("PASS: greeting matches")
