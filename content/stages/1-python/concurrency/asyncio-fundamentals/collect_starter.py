import asyncio

async def fetch_label(name: str, events: list[str]) -> str:
    events.append(f"start:{name}")
    await asyncio.sleep(0)
    events.append(f"end:{name}")
    return name.upper()

async def collect(events: list[str]) -> tuple[str, str]:
    north = await fetch_label("north", events)
    south = await fetch_label("south", events)
    return north, south
