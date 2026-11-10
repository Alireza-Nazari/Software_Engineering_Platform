import subprocess
import sys

result = subprocess.run(
    [sys.executable, "-c", "print('hello from the child')"],
    capture_output=True,
    text=True,
    check=True,
    timeout=5,
)
print(result.stdout.strip())
print("status:", result.returncode)
