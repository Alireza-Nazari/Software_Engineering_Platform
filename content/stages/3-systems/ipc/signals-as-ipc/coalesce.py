import os
import signal
from types import FrameType

calls = 0

def on_usr1(signum: int, frame: FrameType | None) -> None:
    global calls
    calls += 1

signal.signal(signal.SIGUSR1, on_usr1)

# Block SIGUSR1 so that it stays pending instead of being delivered.
signal.pthread_sigmask(signal.SIG_BLOCK, {signal.SIGUSR1})
for _ in range(3):
    os.kill(os.getpid(), signal.SIGUSR1)
print("sent 3, handler calls so far:", calls)
print("pending now:", [s.name for s in signal.sigpending()])

# Unblock: the kernel delivers what is pending.
signal.pthread_sigmask(signal.SIG_UNBLOCK, {signal.SIGUSR1})
print("after unblock, handler calls:", calls)
