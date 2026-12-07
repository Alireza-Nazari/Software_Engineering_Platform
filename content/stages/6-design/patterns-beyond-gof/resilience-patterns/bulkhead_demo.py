from collections.abc import Callable
from threading import BoundedSemaphore

class Saturated(Exception):
    pass

class Bulkhead:
    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be positive")
        self.slots = BoundedSemaphore(capacity)

    def call(self, operation: Callable[[], str]) -> str:
        if not self.slots.acquire(blocking=False):
            raise Saturated("no free slot")
        try:
            return operation()
        finally:
            self.slots.release()

if __name__ == "__main__":
    payments = Bulkhead(1)
    recommendations = Bulkhead(1)

    def slow_recommendation() -> str:
        # Hold the recommendation slot while testing two other arrivals.
        try:
            recommendations.call(lambda: "another recommendation")
        except Saturated:
            print("recommendations: rejected")
        print("payments:", payments.call(lambda: "accepted"))
        raise TimeoutError("recommendation timed out")

    try:
        recommendations.call(slow_recommendation)
    except TimeoutError:
        print("recommendations: timeout")

    print("recommendations:", recommendations.call(lambda: "recovered"))
