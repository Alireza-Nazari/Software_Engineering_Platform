"""A read timeout resets with every chunk; only an outer deadline caps the total."""

import asyncio
import time

import httpx


async def slow_server(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    await reader.readuntil(b"\r\n\r\n")  # Ignore the request details.
    writer.write(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n")
    for _ in range(10):  # One chunk every 0.2 s: 2 s in total.
        writer.write(b"1\r\nx\r\n")
        await writer.drain()
        await asyncio.sleep(0.2)
    writer.write(b"0\r\n\r\n")
    await writer.drain()
    writer.close()


async def download(url: str, timeout: httpx.Timeout) -> int:
    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.get(url)
        return len(response.content)


async def main() -> None:
    server = await asyncio.start_server(slow_server, "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]
    url = f"http://127.0.0.1:{port}/"
    timeout = httpx.Timeout(0.3)  # Read limit 0.3 s per chunk wait.

    start = time.monotonic()
    size = await download(url, timeout)
    elapsed = time.monotonic() - start
    print(f"read timeout 0.3 s only: got {size} bytes after {'more' if elapsed > 2 else 'less'} than 2 s")

    start = time.monotonic()
    try:
        async with asyncio.timeout(1.0):
            await download(url, timeout)
    except TimeoutError:
        print(f"plus asyncio.timeout(1.0): TimeoutError after about {round(time.monotonic() - start)} s")
    server.close()


asyncio.run(main())
