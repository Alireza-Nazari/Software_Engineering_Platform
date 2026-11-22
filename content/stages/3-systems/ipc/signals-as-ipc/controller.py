import os
import signal
import subprocess
import sys
import tempfile

with tempfile.TemporaryDirectory() as tmp:
    config = os.path.join(tmp, "app.conf")
    worker = subprocess.Popen(
        [sys.executable, "reloader.py", config],
        stdout=subprocess.PIPE,
        text=True,
    )
    assert worker.stdout is not None
    print("controller: worker says", worker.stdout.readline().strip())

    for level in ("level=info", "level=debug"):
        with open(config, "w") as f:
            f.write(level)
        worker.send_signal(signal.SIGUSR1)           # "look at the file"
        print("controller:", worker.stdout.readline().strip())

    worker.send_signal(signal.SIGTERM)
    print("controller:", worker.stdout.readline().strip())
    print("controller: worker exit code", worker.wait())
