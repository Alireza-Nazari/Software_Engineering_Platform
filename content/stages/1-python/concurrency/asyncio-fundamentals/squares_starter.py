import asyncio

async def square(value: int, events: list[str]) -> int:
    events.append(f"start:{value}")
    await asyncio.sleep(0)
    events.append(f"end:{value}")
    return value * value

async def squares(values: list[int], events: list[str]) -> list[int]:
    raise NotImplementedError
