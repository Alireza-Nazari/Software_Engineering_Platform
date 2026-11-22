import os
import signal
import subprocess
import sys

# A receiver that is slow to get ready: it installs its handler only after 0.5 s.
receiver_code = """
import signal, time
time.sleep(0.5)
signal.signal(signal.SIGUSR1, lambda s, f: print("got it", flush=True))
signal.pause()
"""

receiver = subprocess.Popen([sys.executable, "-c", receiver_code])
receiver.send_signal(signal.SIGUSR1)           # fired too early: no handler yet
receiver.wait()                                # the default action already ended it
print("returncode:", receiver.returncode, "->", signal.Signals(-receiver.returncode).name)

# The checklist step "is the target alive?" now gives a different answer.
try:
    os.kill(receiver.pid, 0)
    print("kill -0: alive")
except ProcessLookupError:
    print("kill -0: ProcessLookupError, the target is gone")
