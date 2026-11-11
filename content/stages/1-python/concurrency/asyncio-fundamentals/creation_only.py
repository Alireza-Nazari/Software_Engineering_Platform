events: list[str] = []

async def mark() -> None:
    events.append("body ran")

pending = mark()
print("after call:", events)
pending.close()
