from dataclasses import dataclass
from typing import Literal

State = Literal["closed", "open", "half-open"]

@dataclass
class Breaker:
    threshold: int = 2
    cooldown: float = 5.0
    state: State = "closed"
    failures: int = 0
    retry_at: float = 0.0

    def __post_init__(self) -> None:
        if self.threshold < 1 or self.cooldown <= 0:
            raise ValueError("threshold and cooldown must be positive")

    def admit(self, now: float) -> bool:
        if self.state == "open":
            if now < self.retry_at:
                return False
            self.state = "half-open"
            return True
        return self.state == "closed"

    def finish(self, success: bool | None, now: float) -> None:
        # An interrupted or unclassified probe gives no recovery evidence.
        if success is None:
            if self.state == "half-open":
                self.state = "open"
                self.retry_at = now + self.cooldown
            return
        if success:
            self.failures = 0
            self.state = "closed"
        else:
            self.failures += 1
            if self.state == "half-open" or self.failures >= self.threshold:
                self.state = "open"
                self.retry_at = now + self.cooldown

if __name__ == "__main__":
    breaker = Breaker()
    for now, success in [(0.0, False), (1.0, False), (2.0, True),
                         (6.0, False), (10.0, True), (11.0, True)]:
        if not breaker.admit(now):
            print(f"t={now:.0f} rejected state={breaker.state}")
            continue
        print(f"t={now:.0f} admitted state={breaker.state}")
        if breaker.state == "half-open":
            print("second probe admitted:", breaker.admit(now))
        breaker.finish(success, now)
        print(f"result={success} state={breaker.state}")
