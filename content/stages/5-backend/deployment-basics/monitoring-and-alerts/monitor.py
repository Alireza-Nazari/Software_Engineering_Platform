from dataclasses import dataclass

@dataclass
class Alert:
    streak: int = 0
    firing: bool = False

    def observe(self, bad: bool | None) -> str:
        if bad is None:
            self.streak = 0
            return "UNKNOWN"
        if bad:
            self.streak += 1
            if self.streak >= 2 and not self.firing:
                self.firing = True
                return "PAGE"
            return "-"
        self.streak = 0
        if self.firing:
            self.firing = False
            return "RESOLVED"
        return "-"

    def state(self) -> str:
        if self.firing:
            return "firing"
        return "pending" if self.streak else "normal"

def classify(errors: int, requests: int) -> bool | None:
    if not 0 <= errors <= requests:
        raise ValueError("invalid counts")
    if requests < 100:
        return None
    return errors / requests >= 0.05

def main() -> None:
    windows: list[tuple[int, int] | None] = [
        (0, 100), (8, 100), None, (9, 100),
        (7, 100), (6, 100), (0, 0), (0, 100)
    ]
    alert = Alert()
    for minute, counts in enumerate(windows, start=1):
        bad = None if counts is None else classify(*counts)
        message = alert.observe(bad)
        print(f"minute={minute} state={alert.state()} message={message}")

if __name__ == "__main__":
    main()
