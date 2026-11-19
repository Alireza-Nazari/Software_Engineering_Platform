import asyncio

orders: list[str] = []


async def handle(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    order = (await reader.readline()).decode().strip()
    orders.append(order)  # the commit happens now
    print("server: committed", order)
    await asyncio.sleep(0.3)  # slow reply
    writer.write(b"ok\n")
    await writer.drain()
    writer.close()


async def place_order(port: int, order: str) -> str:
    try:
        async with asyncio.timeout(0.1):
            reader, writer = await asyncio.open_connection("127.0.0.1", port)
            writer.write(f"{order}\n".encode())
            await writer.drain()
            return (await reader.readline()).decode().strip()
    except TimeoutError:
        return "unknown"


async def main() -> None:
    server = await asyncio.start_server(handle, "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]
    print("client:", await place_order(port, "order-1"))
    await asyncio.sleep(0.4)
    print("server orders:", orders)
    server.close()
    await server.wait_closed()


if __name__ == "__main__":
    asyncio.run(main())
