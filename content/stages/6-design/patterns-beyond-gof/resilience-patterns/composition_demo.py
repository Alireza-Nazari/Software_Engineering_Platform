from collections.abc import Callable

from breaker import Breaker
from budget import Clock, TemporaryFailure, retry_read
from bulkhead_demo import Bulkhead


class CircuitOpen(Exception):
    pass


def protected_read(
    read: Callable[[float], str],
    timeout: float,
    clock: Clock,
    breaker: Breaker,
    bulkhead: Bulkhead,
) -> str:
    def through_breaker() -> str:
        if not breaker.admit(clock.now()):
            raise CircuitOpen("dependency not admitted")
        outcome: bool | None = None
        try:
            result = read(timeout)
        except TemporaryFailure:
            outcome = False
            raise
        else:
            outcome = True
            return result
        finally:
            breaker.finish(outcome, clock.now())

    return bulkhead.call(through_breaker)


if __name__ == "__main__":
    clock = Clock()
    breaker = Breaker()
    stock = Bulkhead(1)
    calls = 0

    def read_stock(timeout: float) -> str:
        global calls
        calls += 1
        clock.advance(min(0.2, timeout))
        print("remote attempt:", calls)
        raise TemporaryFailure("stock unavailable")

    def choose_delay(cap: float) -> float:
        # A fresh admission proves the previous attempt returned its permit.
        print("before wait:", stock.call(lambda: "slot free"))
        return cap / 2

    try:
        retry_read(
            lambda timeout: protected_read(read_stock, timeout, clock, breaker, stock),
            clock,
            choose_delay,
        )
    except CircuitOpen:
        print("operation: circuit open")
    print("after rejection:", stock.call(lambda: "slot free"))
    print(f"remote calls={calls} elapsed={clock.now():.1f}s")

    clock.advance(5.0)
    print("probe:", protected_read(lambda timeout: "ready", 0.3, clock, breaker, stock))
    print("breaker:", breaker.state)
