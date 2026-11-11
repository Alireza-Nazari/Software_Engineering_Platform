import subprocess
import sys

child_code = """import atexit, sys, time
atexit.register(print, 'atexit: goodbye')
try:
    print('ready', flush=True)
    time.sleep(60)
finally:
    print('finally: cleanup')
"""

for label, stop in (("terminate", subprocess.Popen.terminate), ("kill", subprocess.Popen.kill)):
    with subprocess.Popen(
        [sys.executable, "-c", child_code],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    ) as process:
        assert process.stdout is not None
        process.stdout.readline()  # Wait until the child is inside its try block.
        stop(process)
        output, _ = process.communicate(timeout=5)
        print(f"{label}: output={output!r} returncode={process.returncode}")
