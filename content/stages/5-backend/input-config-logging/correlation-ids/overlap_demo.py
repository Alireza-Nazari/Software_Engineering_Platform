import asyncio
from contextvars import ContextVar

shared_id = "-"
request_id: ContextVar[str] = ContextVar("request_id", default="-")


async def main() -> None:
    a_bound = asyncio.Event()
    b_bound = asyncio.Event()
    a_read = asyncio.Event()

    async def handle(label: str) -> None:
        global shared_id  # Deliberate bug: every task writes the same string slot.
        if label == "B":
            await a_bound.wait()
        shared_id = label
        token = request_id.set(label)
        try:
            if label == "A":
                a_bound.set()
                await b_bound.wait()
            else:
                b_bound.set()
                await a_read.wait()
            print(label, "global=" + shared_id, "context=" + request_id.get())
            if label == "A":
                a_read.set()
        finally:
            request_id.reset(token)

    await asyncio.gather(handle("A"), handle("B"))
    print("parent context=" + request_id.get())


if __name__ == "__main__":
    asyncio.run(main())
