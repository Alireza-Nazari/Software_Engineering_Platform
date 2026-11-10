import subprocess
import sys

command = [sys.executable, "-c", "import sys; print('bad input', file=sys.stderr); sys.exit(4)"]
result = subprocess.run(command, capture_output=True, text=True, timeout=5)
print("buggy wrapper: success")  # BUG: the wrapper ignores the child's status.
print("observed status:", result.returncode)
print("observed stderr:", result.stderr.strip())

try:
    subprocess.run(command, capture_output=True, text=True, check=True, timeout=5)
except subprocess.CalledProcessError as error:
    print("fixed wrapper: failed with", error.returncode)
