import argparse
import asyncio


async def check_echo() -> None:
    handler_done = asyncio.Event()

    async def echo(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        try:
            message = await reader.readline()
            writer.write(message)
            await writer.drain()
        finally:
            writer.close()
            await writer.wait_closed()
            handler_done.set()

    server = await asyncio.start_server(echo, "127.0.0.1", 0)
    async with server:
        port = server.sockets[0].getsockname()[1]
        reader, writer = await asyncio.open_connection("127.0.0.1", port)
        try:
            writer.write(b"hello\n")
            await writer.drain()
            response = await reader.readline()
            assert response == b"hello\n"
        finally:
            writer.close()
            await writer.wait_closed()
        await handler_done.wait()
    print("echo: hello")
    print("connections and listener closed")


async def main() -> None:
    async with asyncio.timeout(5):
        await check_echo()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("backend", choices=["standard", "uvloop"])
    if parser.parse_args().backend == "standard":
        asyncio.run(main())
    else:
        import uvloop

        uvloop.run(main())
