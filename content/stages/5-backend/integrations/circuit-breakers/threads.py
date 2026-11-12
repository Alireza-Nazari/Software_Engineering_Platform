import threading
import time

import pybreaker

breaker = pybreaker.CircuitBreaker(fail_max=100, reset_timeout=60)


def provider() -> str:
    time.sleep(0.2)  # A slow but working provider.
    return "quote ready"


def worker() -> None:
    breaker.call(provider)


started = time.perf_counter()
threads = [threading.Thread(target=worker) for _ in range(4)]
for thread in threads:
    thread.start()
for thread in threads:
    thread.join()
print(f"4 threads, 0.2 s each, total: {time.perf_counter() - started:.1f} s")
