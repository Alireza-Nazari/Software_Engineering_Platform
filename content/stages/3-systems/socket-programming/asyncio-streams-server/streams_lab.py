"""Finite asyncio streams lab; run with Python 3.13, no packages required."""

import asyncio

HOST = "127.0.0.1"
MAX_PAYLOAD = 32
DEADLINE = 2.0


async def read_frame(reader: asyncio.StreamReader) -> bytes | None:
    try:
        async with asyncio.timeout(DEADLINE):
            frame = await reader.readuntil(b"\n")
    except asyncio.IncompleteReadError as error:
        if error.partial:
            raise ValueError("truncated frame") from error
        return None
    except asyncio.LimitOverrunError as error:
        raise ValueError("frame too long") from error
    if len(frame) - 1 > MAX_PAYLOAD:
        raise ValueError("frame too long")
    return frame


async def close_writer(writer: asyncio.StreamWriter) -> None:
    writer.close()
    try:
        async with asyncio.timeout(DEADLINE):
            await writer.wait_closed()
    except (TimeoutError, ConnectionError):
        writer.transport.abort()
    except asyncio.CancelledError:
        writer.transport.abort()
        raise


async def handle(reader: asyncio.StreamReader,
                 writer: asyncio.StreamWriter) -> None:
    try:
        while (frame := await read_frame(reader)) is not None:
            writer.write(frame)
            async with asyncio.timeout(DEADLINE):
                await writer.drain()
    except (ValueError, TimeoutError, ConnectionError):
        # This small protocol closes rejected or stalled sessions without a reply.
        pass
    finally:
        await close_writer(writer)


async def exchange(port: int, payload: bytes) -> bytes:
    async with asyncio.timeout(DEADLINE):
        reader, writer = await asyncio.open_connection(
            HOST, port, limit=MAX_PAYLOAD)
    try:
        writer.write(payload)
        async with asyncio.timeout(DEADLINE):
            await writer.drain()
        reply = await read_frame(reader)
        if reply is None:
            raise ValueError("missing reply")
        return reply
    finally:
        await close_writer(writer)


async def demonstrate(port: int) -> None:
    async with asyncio.TaskGroup() as group:
        first = group.create_task(exchange(port, b"one\n"))
        second = group.create_task(exchange(port, b"two\n"))
    print("clients:", first.result(), second.result())

    reader, writer = await asyncio.open_connection(HOST, port, limit=MAX_PAYLOAD)
    try:
        writer.write(b"par")
        await writer.drain()
        # Leave one request incomplete while another connection finishes.
        print("other client:", await exchange(port, b"ready\n"))
        writer.write(b"tial\n")
        await writer.drain()
        print("fragmented:", await read_frame(reader))

        writer.write(b"red\nblue\n")
        await writer.drain()
        print("two frames:", await read_frame(reader), await read_frame(reader))
    finally:
        await close_writer(writer)

    for label, payload in (("oversized", b"x" * (MAX_PAYLOAD + 1) + b"\n"),
                           ("truncated", b"tail")):
        reader, writer = await asyncio.open_connection(HOST, port)
        try:
            writer.write(payload)
            await writer.drain()
            writer.write_eof()  # Finish sending, but keep receiving the server's EOF.
            async with asyncio.timeout(DEADLINE):
                assert await reader.read(1) == b"", "invalid frame was echoed"
            print(f"{label}: connection closed without reply")
        finally:
            await close_writer(writer)


async def main() -> None:
    tasks: set[asyncio.Task[None]] = set()

    def finished(task: asyncio.Task[None]) -> None:
        tasks.discard(task)
        if not task.cancelled():
            task.result()  # Unexpected bugs reach the loop's exception handler.

    def connected(reader: asyncio.StreamReader,
                  writer: asyncio.StreamWriter) -> None:
        task = asyncio.create_task(handle(reader, writer))
        tasks.add(task)
        task.add_done_callback(finished)

    server = await asyncio.start_server(
        connected, HOST, 0, limit=MAX_PAYLOAD)
    port = server.sockets[0].getsockname()[1]
    try:
        async with asyncio.timeout(10):
            await demonstrate(port)
    finally:
        server.close()
        # Also close a connection whose handler has not started running yet.
        server.close_clients()
        pending = tuple(tasks)
        for task in pending:
            task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)
        await server.wait_closed()
    print("shutdown: listener closed, handlers finished")


if __name__ == "__main__":
    asyncio.run(main())
