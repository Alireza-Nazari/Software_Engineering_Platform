def classify(status: int | None) -> str:
    if status is not None and 200 <= status < 300:
        return "delivered"
    if status is None or status in (408, 429) or 500 <= status < 600:
        return "retry"
    return "failed"


def delay(attempt: int, jitter_unit: float) -> float:
    if attempt < 1 or not 0 <= jitter_unit <= 1:
        raise ValueError("invalid attempt or jitter")
    ceiling = float(min(8, 2 ** min(attempt, 3)))
    return ceiling * (0.5 + 0.5 * jitter_unit)


def simulate(statuses: list[int | None]) -> None:
    now = 0.0
    for attempt, status in enumerate(statuses, start=1):
        state = classify(status)
        if state == "retry" and attempt >= 4:
            state = "failed"
        print(f"attempt={attempt} at={now:.1f}s status={status} state={state}")
        if state != "retry":
            break
        now += delay(attempt, jitter_unit=0.5)


simulate([None, 503, 204])
print("permanent error:", classify(400))
print("rate limit:", classify(429))
simulate([503, 503, 503, 503])
