import atexit
import sys


def close_resource() -> None:
    print("atexit: close resource")


def report() -> None:
    print("atexit: report while resource is open")


def canceled() -> None:
    print("this callback was removed")


atexit.register(close_resource)
atexit.register(report)
atexit.register(canceled)
atexit.unregister(canceled)
try:
    print("body")
    sys.exit(0)
finally:
    print("finally: leave the current scope")
