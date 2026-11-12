import pybreaker

attempts = 0


def provider() -> str:
    global attempts
    attempts += 1
    raise TimeoutError("provider did not reply")


def quote_request() -> str:
    breaker = pybreaker.CircuitBreaker(fail_max=2, reset_timeout=60)  # Bug: new object per request
    try:
        return breaker.call(provider)
    except (TimeoutError, pybreaker.CircuitBreakerError):
        return f"unavailable ({breaker.current_state})"


for request in range(1, 5):
    print(request, quote_request(), "provider attempts:", attempts)
