from datetime import UTC, datetime, timedelta
from unittest.mock import patch

import pybreaker

breaker = pybreaker.CircuitBreaker(fail_max=1, reset_timeout=10)
start = datetime(2030, 1, 1, tzinfo=UTC)


def provider(healthy: bool) -> str:
    print("provider sees:", breaker.current_state)
    if not healthy:
        raise TimeoutError("provider did not reply")
    return "quote ready"


# Replace the library's clock only inside this deterministic test.
with patch("pybreaker.datetime") as clock:
    for seconds, healthy in [(0, False), (9, True), (10, False), (19, True), (20, True)]:
        clock.now.return_value = start + timedelta(seconds=seconds)
        try:
            result = breaker.call(provider, healthy)
        except pybreaker.CircuitBreakerError:
            result = "unavailable"
        print(seconds, result, breaker.current_state)
