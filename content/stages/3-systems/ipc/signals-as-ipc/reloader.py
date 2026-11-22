import signal
import sys

config_path = sys.argv[1]
wanted = {signal.SIGUSR1, signal.SIGTERM}

# Block the signals, then ask for them one at a time with sigwait.
signal.pthread_sigmask(signal.SIG_BLOCK, wanted)
print("ready", flush=True)

while True:
    sig = signal.sigwait(wanted)
    if sig == signal.SIGTERM:
        print("worker: SIGTERM, shutting down", flush=True)
        break
    with open(config_path) as f:
        print("worker: SIGUSR1, config is now:", f.read().strip(), flush=True)
