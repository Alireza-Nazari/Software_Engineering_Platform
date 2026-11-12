import pybreaker
from tenacity import Retrying, retry_if_exception_type, stop_after_attempt, wait_none


def compare(breaker_inside: bool) -> None:
    breaker = pybreaker.CircuitBreaker(fail_max=2, reset_timeout=60)
    retries = Retrying(
        retry=retry_if_exception_type(TimeoutError),
        stop=stop_after_attempt(3),
        wait=wait_none(),  # No waiting in this simulation.
        reraise=True,
    )
    attempts = 0

    def provider() -> str:
        nonlocal attempts
        attempts += 1
        raise TimeoutError("provider did not reply")

    print("breaker inside" if breaker_inside else "breaker outside")
    for request in range(1, 3):
        try:
            if breaker_inside:
                retries(breaker.call, provider)
            else:
                breaker.call(retries, provider)
        except (TimeoutError, pybreaker.CircuitBreakerError) as error:
            print(request, type(error).__name__, "attempts:", attempts,
                  "failures:", breaker.fail_counter)


compare(True)
compare(False)
