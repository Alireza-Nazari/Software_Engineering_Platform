import inspect
from collections.abc import AsyncIterator

async def one() -> int:
    return 10

async def many() -> AsyncIterator[int]:
    yield 10

print("one is coroutine function:", inspect.iscoroutinefunction(one))
print("many is generator function:", inspect.isasyncgenfunction(many))
stream = many()
print("iterator returns itself:", stream.__aiter__() is stream)
print("stream is awaitable:", inspect.isawaitable(stream))
