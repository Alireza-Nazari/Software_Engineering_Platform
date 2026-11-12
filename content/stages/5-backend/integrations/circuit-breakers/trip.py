import pybreaker

breaker = pybreaker.CircuitBreaker(fail_max=2, reset_timeout=60)
attempts = 0


def provider() -> str:
    global attempts
    attempts += 1
    raise TimeoutError("provider did not reply")


for request in range(1, 4):
    try:
        breaker.call(provider)
    except (TimeoutError, pybreaker.CircuitBreakerError) as error:
        print(request, type(error).__name__, breaker.current_state)
print("provider attempts:", attempts)
