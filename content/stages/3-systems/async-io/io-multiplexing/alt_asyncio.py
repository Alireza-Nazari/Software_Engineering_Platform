"""Preview of the next lesson: the same two streams with asyncio."""

import asyncio
import socket


async def read_lines(name: str, sock: socket.socket) -> None:
    reader, _ = await asyncio.open_connection(sock=sock)
    while line := await reader.readline():  # The event loop's selector waits here.
        print(f"{name}: {line.decode('ascii').rstrip()}")


async def main() -> None:
    slow_r, slow_w = socket.socketpair()
    fast_r, fast_w = socket.socketpair()
    slow_w.sendall(b"hel")
    fast_w.sendall(b"ok\n")
    fast_w.shutdown(socket.SHUT_WR)
    task = asyncio.gather(read_lines("slow", slow_r), read_lines("fast", fast_r))
    await asyncio.sleep(0.1)  # Let the fast line finish first.
    slow_w.sendall(b"lo\n")
    slow_w.shutdown(socket.SHUT_WR)
    await task


asyncio.run(main())
