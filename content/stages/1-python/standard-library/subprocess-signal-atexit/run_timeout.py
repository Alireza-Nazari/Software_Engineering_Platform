import subprocess
import sys

try:
    subprocess.run(
        [sys.executable, "-c", "import time; time.sleep(60)"],
        check=True,
        timeout=0.1,
    )
except subprocess.TimeoutExpired:
    print("deadline exceeded; run() killed and waited for its child")
