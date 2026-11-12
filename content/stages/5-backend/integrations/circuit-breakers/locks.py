import threading
import time

import pybreaker

breaker = pybreaker.CircuitBreaker(fail_max=2, reset_timeout=60)
attempts = 0


def provider() -> str:
    global attempts
    attempts += 1
    time.sleep(0.1)  # A hung provider, scaled down.
    raise TimeoutError("provider did not reply")


def worker() -> None:
    try:
        breaker.call(provider)
    except (TimeoutError, pybreaker.CircuitBreakerError):
        pass


threads = [threading.Thread(target=worker) for _ in range(20)]
for thread in threads:
    thread.start()
for thread in threads:
    thread.join()
print("20 threads, provider attempts:", attempts)
