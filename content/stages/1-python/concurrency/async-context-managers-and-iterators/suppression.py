import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

@asynccontextmanager
async def logged_scope(propagate: bool) -> AsyncIterator[None]:
    try:
        yield
    except ValueError:
        print("logged failure")
        if propagate:
            raise
        # BUG when propagate is False: the error disappears here.
    finally:
        print("cleanup")

async def main() -> None:
    for propagate in (False, True):
        print("propagate", propagate)
        try:
            async with logged_scope(propagate):
                raise ValueError("broken row")
        except ValueError:
            print("caller caught error")
        else:
            print("caller saw success")

asyncio.run(main())
