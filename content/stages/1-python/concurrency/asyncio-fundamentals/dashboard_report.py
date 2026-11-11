import asyncio

async def fetch_name(user_id: int) -> str:
    await asyncio.sleep(0)
    return {7: "Mina"}[user_id]

async def fetch_unread(user_id: int) -> int:
    await asyncio.sleep(0)
    return {7: 3}[user_id]

async def report(user_id: int) -> str:
    name_task = asyncio.create_task(fetch_name(user_id))
    unread_task = asyncio.create_task(fetch_unread(user_id))
    # Observe both tasks, even when one service fails.
    name: str | None = None
    unread: int | None = None
    try:
        name = await name_task
    except KeyError:
        pass
    try:
        unread = await unread_task
    except KeyError:
        pass
    if name is None or unread is None:
        return "Report unavailable"
    return f"{name}: {unread} unread"

async def main() -> None:
    print(await report(7))
    print(await report(99))

asyncio.run(main())
