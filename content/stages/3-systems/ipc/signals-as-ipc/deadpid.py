import os
import subprocess
import sys

child = subprocess.Popen([sys.executable, "-c", "pass"])
child.wait()                              # the child has exited and been reaped

for label, pid in (("exited child", child.pid), ("init (pid 1)", 1), ("this process", os.getpid())):
    try:
        os.kill(pid, 0)                   # signal 0 sends nothing, it only checks
        print(f"{label}: exists and we may signal it")
    except ProcessLookupError as e:
        print(f"{label}: ProcessLookupError ({e.strerror})")
    except PermissionError as e:
        print(f"{label}: PermissionError ({e.strerror})")
