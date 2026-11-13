"""Observe elapsed time and resource counters on macOS or Linux, Python 3.13."""
import resource
import time


def observe() -> None:
    before = resource.getrusage(resource.RUSAGE_SELF)
    started = time.perf_counter()
    for _ in range(8):
        time.sleep(0.005)
    elapsed = time.perf_counter() - started
    after = resource.getrusage(resource.RUSAGE_SELF)
    cpu = (after.ru_utime + after.ru_stime) - (before.ru_utime + before.ru_stime)
    print(f"elapsed_ms={elapsed * 1000:.3f}")
    print(f"cpu_ms={cpu * 1000:.3f}")
    print(f"voluntary_delta={after.ru_nvcsw - before.ru_nvcsw}")
    print(f"involuntary_delta={after.ru_nivcsw - before.ru_nivcsw}")


if __name__ == "__main__":
    observe()
