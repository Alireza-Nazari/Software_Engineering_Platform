"""Run locally with Python 3.13 on macOS or Linux."""
import signal

signal.signal(signal.SIGINT, signal.default_int_handler)
try:
    print("work started")
    signal.raise_signal(signal.SIGINT)
    print("work continued")
except KeyboardInterrupt:
    print("caught KeyboardInterrupt")
finally:
    print("cleanup ran")
