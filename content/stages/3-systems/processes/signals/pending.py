"""Run in a fresh, single-threaded Python process on macOS or Linux."""
import os
import signal

watched = {signal.SIGTERM}
previous = signal.pthread_sigmask(signal.SIG_BLOCK, watched)
try:
    for _ in range(3):
        os.kill(os.getpid(), signal.SIGTERM)
    print("pending before:", signal.SIGTERM in signal.sigpending())
    received = signal.sigwait(watched)
    print("consumed:", signal.Signals(received).name)
    print("pending after:", signal.SIGTERM in signal.sigpending())
finally:
    signal.pthread_sigmask(signal.SIG_SETMASK, previous)
