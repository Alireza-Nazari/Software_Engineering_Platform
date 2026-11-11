import asyncio
from typing import Self

class Tickets:
    def __init__(self, stop: int) -> None:
        self.position = 0
        self.stop = stop

    def __aiter__(self) -> Self:
        return self

    async def __anext__(self) -> int:
        if self.position >= self.stop:
            raise StopAsyncIteration
        await asyncio.sleep(0)
        item = self.position
        self.position += 1
        return item

async def main() -> None:
    tickets = Tickets(2)
    async for ticket in tickets:
        print("ticket", ticket)
    else:
        print("exhausted")
    print("again", await anext(tickets, "done"))

asyncio.run(main())
