from collections.abc import Callable
from dataclasses import dataclass

class TemporaryFailure(Exception):
    pass

class BudgetExpired(Exception):
    pass

@dataclass
class Clock:
    value: float = 0.0

    def now(self) -> float:
        return self.value

    def advance(self, seconds: float) -> None:
        self.value += seconds

def retry_read(
    read: Callable[[float], str],
    clock: Clock,
    choose_delay: Callable[[float], float],
    *,
    budget: float = 1.0,
    max_attempts: int = 3,
) -> str:
    if budget <= 0 or max_attempts < 1:
        raise ValueError("budget and max_attempts must be positive")
    deadline = clock.now() + budget
    delay_cap = 0.2
    for attempt in range(1, max_attempts + 1):
        remaining = deadline - clock.now()
        if remaining <= 0:
            raise BudgetExpired("no time for another attempt")
        try:
            result = read(min(0.3, remaining))
        except TemporaryFailure:
            if attempt == max_attempts:
                raise
            delay = choose_delay(delay_cap)
            if not 0 <= delay <= delay_cap:
                raise ValueError("delay outside allowed range")
            if clock.now() + delay >= deadline:
                raise BudgetExpired("no time after backoff") from None
            print(f"wait {delay:.1f}s")
            clock.advance(delay)
            delay_cap = min(0.4, delay_cap * 2)
        else:
            if clock.now() >= deadline:
                raise BudgetExpired("response arrived too late")
            return result
    raise AssertionError("unreachable")

if __name__ == "__main__":
    clock = Clock()
    responses = iter(["busy", "busy", "ready"])

    def read_stock(timeout: float) -> str:
        print(f"t={clock.now():.1f} timeout={timeout:.1f}")
        clock.advance(min(0.2, timeout))
        if timeout < 0.2 or next(responses) == "busy":
            raise TemporaryFailure("attempt failed")
        return "in stock"

    # Fixed draws make the trace reproducible; live clients use random draws.
    print(retry_read(read_stock, clock, lambda cap: cap / 2))
    print(f"elapsed={clock.now():.1f}s")
