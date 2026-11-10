def threshold_delay(delays: list[int | None], required: int) -> int | None:
    if not 1 <= required <= len(delays):
        raise ValueError("invalid threshold")
    arrived = sorted(delay for delay in delays if delay is not None)
    return arrived[required - 1] if len(arrived) >= required else None

delays: list[int | None] = [4, 9, None]
for required in (1, 2, 3):
    delay = threshold_delay(delays, required)
    result = "unavailable" if delay is None else f"{delay} ms"
    print(f"threshold {required}: {result}")
