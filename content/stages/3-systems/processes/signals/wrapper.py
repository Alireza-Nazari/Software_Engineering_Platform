"""Compare signalling a wrapper PID with signalling its process group."""
import os
import signal
import subprocess
import time

# The shell runs "sleep" as a separate child, then keeps going, so the
# wrapper (sh) and the real worker (sleep) have different PIDs.
CMD = "sleep 30; echo finished"


def alive(pid: int) -> bool:
    try:
        os.kill(pid, 0)  # signal 0: existence and permission check only
    except ProcessLookupError:  # ESRCH
        return False
    return True


def worker_pid(wrapper_pid: int) -> int:
    for _ in range(100):
        out = subprocess.run(["pgrep", "-P", str(wrapper_pid)],
                             capture_output=True, text=True).stdout.split()
        if out:
            return int(out[0])
        time.sleep(0.05)
    raise RuntimeError("worker never appeared")


def run(use_group: bool) -> None:
    wrapper = subprocess.Popen(["sh", "-c", CMD], start_new_session=True)
    worker = worker_pid(wrapper.pid)
    if use_group:
        os.killpg(os.getpgid(wrapper.pid), signal.SIGTERM)  # whole group
    else:
        wrapper.terminate()  # wrapper PID only
    wrapper.wait()
    time.sleep(0.3)
    label = "killpg(group)" if use_group else "terminate(wrapper)"
    print(f"{label}: wrapper_rc={wrapper.returncode}, "
          f"worker_still_alive={alive(worker)}")
    if alive(worker):
        os.kill(worker, signal.SIGKILL)  # tidy up the leftover worker


run(use_group=False)
run(use_group=True)
