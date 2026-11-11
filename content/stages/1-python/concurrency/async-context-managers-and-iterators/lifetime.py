import asyncio
from types import TracebackType
from typing import Literal

class Loan:
    async def __aenter__(self) -> str:
        await asyncio.sleep(0)
        print("enter")
        return "reader"

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        tb: TracebackType | None,
    ) -> Literal[False]:
        await asyncio.sleep(0)
        print("exit", "normal" if exc_type is None else exc_type.__name__)
        return False

async def main() -> None:
    try:
        async with Loan() as label:
            print("body", label)
            raise ValueError("bad record")
    except ValueError:
        print("caller saw failure")

asyncio.run(main())
