import subprocess
import sys

value = "quarter one; echo SURPRISE"
result = subprocess.run(
    [sys.executable, "-c", "import sys; print(sys.argv[1])", value],
    capture_output=True,
    text=True,
    check=True,
    timeout=5,
)
print(result.stdout.strip())
