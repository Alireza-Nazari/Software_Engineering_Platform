import os
import resource
from collections.abc import Callable

def cpu_times() -> tuple[float, float]:
    usage = resource.getrusage(resource.RUSAGE_SELF)
    return usage.ru_utime, usage.ru_stime

def measure(label: str, work: Callable[[], None]) -> None:
    u0, s0 = cpu_times()
    work()
    u1, s1 = cpu_times()
    print(f"{label:<12} user {u1 - u0:.2f}s  sys {s1 - s0:.2f}s")

def compute() -> None:
    total = 0
    for i in range(3_000_000):
        total += i * i

def many_writes() -> None:
    fd = os.open(os.devnull, os.O_WRONLY)
    try:
        for _ in range(300_000):
            os.write(fd, b"x")
    finally:
        os.close(fd)

measure("computation", compute)
measure("1-byte writes", many_writes)
