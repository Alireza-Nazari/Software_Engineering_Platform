from collections.abc import Generator


class Pause:
    def __await__(self) -> Generator[None, None, None]:
        yield


async def work() -> None:
    item = "book"
    print("work:start")
    await Pause()
    print("work:end", item)


pending = work()
pending.send(None)
print("ping")
try:
    pending.send(None)
except StopIteration:
    pass
