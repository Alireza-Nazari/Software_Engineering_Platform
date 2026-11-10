import subprocess
import sys

with subprocess.Popen(
    [sys.executable, "-c", "import time; time.sleep(60)"],
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True,
) as process:
    try:
        process.communicate(timeout=0.1)
    except subprocess.TimeoutExpired:
        print("still running:", process.poll() is None)
        process.kill()
        process.communicate()  # Drain both streams and collect the exit status.
    finally:
        if process.poll() is None:
            process.kill()
            process.communicate()
    print("status collected:", process.returncode is not None)
