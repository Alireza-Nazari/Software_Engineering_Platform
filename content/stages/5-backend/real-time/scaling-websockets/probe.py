"""Run against room_app on ports 8001 and 8002; fails if routing is incorrect."""

import asyncio
import json

from websockets.asyncio.client import ClientConnection, connect


async def receive(connection: ClientConnection) -> dict[str, str]:
    return dict(json.loads(await asyncio.wait_for(connection.recv(), 3)))


async def expect_quiet(connection: ClientConnection) -> None:
    try:
        await asyncio.wait_for(connection.recv(), 0.2)
    except TimeoutError:
        return
    raise AssertionError("Unexpected duplicate or wrong-room event")


async def main() -> None:
    async with (
        connect("ws://127.0.0.1:8001/ws/lobby") as alice,
        connect("ws://127.0.0.1:8002/ws/lobby") as bob,
        connect("ws://127.0.0.1:8002/ws/garden") as eve,
    ):
        assert await receive(alice) == {"ready": "lobby"}
        assert await receive(bob) == {"ready": "lobby"}
        assert await receive(eve) == {"ready": "garden"}
        await alice.send("hello")
        first, second = await asyncio.gather(receive(alice), receive(bob))
        assert first == second and first["text"] == "hello"
        print("Cross-process delivery: Alice and Bob received the same event")
        await asyncio.gather(*(expect_quiet(c) for c in (alice, bob, eve)))
        print("Room isolation and no duplicate: passed")
        await bob.send("reply")
        first, second = await asyncio.gather(receive(alice), receive(bob))
        assert first == second and first["text"] == "reply"
        print("Reverse direction: passed")


if __name__ == "__main__":
    asyncio.run(main())
