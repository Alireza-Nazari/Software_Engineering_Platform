import subprocess
import sys

child_code = """import sys
data = sys.stdin.read()
print(data.upper(), end='')
print('read two lines', file=sys.stderr)
"""
result = subprocess.run(
    [sys.executable, "-c", child_code],
    input="apple\npear\n",
    capture_output=True,
    text=True,
    encoding="utf-8",
    check=True,
    timeout=5,
)
print("stdout:", repr(result.stdout))
print("stderr:", repr(result.stderr))
print("status:", result.returncode)
