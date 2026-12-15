import asyncio
import os

import asyncpg


async def reserve(conn: asyncpg.Connection, reservation_id: int) -> None:
    async with conn.transaction():
        remaining = await conn.fetchval(
            "UPDATE stock SET available = available - 1 "
            "WHERE id = $1 AND available > 0 RETURNING available", 7,
        )
        if remaining is None:
            raise ValueError("out of stock")
        await conn.execute(
            "INSERT INTO reservation VALUES ($1, $2)", reservation_id, 7,
        )


async def main() -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL"], timeout=5, command_timeout=5)
    try:
        await conn.execute(
            "CREATE TEMP TABLE stock "
            "(id integer PRIMARY KEY, available integer NOT NULL CHECK (available >= 0))"
        )
        await conn.execute(
            "CREATE TEMP TABLE reservation "
            "(id integer PRIMARY KEY, stock_id integer NOT NULL REFERENCES stock(id))"
        )
        await conn.execute("INSERT INTO stock VALUES (7, 1)")
        await conn.execute("INSERT INTO reservation VALUES (9, 7)")

        # Deliberate bug: the debit commits before the duplicate insert fails.
        try:
            await conn.execute("UPDATE stock SET available = available - 1 WHERE id = 7")
            await conn.execute("INSERT INTO reservation VALUES (9, 7)")
        except asyncpg.UniqueViolationError:
            print("broken:", await conn.fetchval("SELECT available FROM stock WHERE id = 7"))

        await conn.execute("UPDATE stock SET available = 1 WHERE id = 7")
        try:
            await reserve(conn, 9)
        except asyncpg.UniqueViolationError:
            print("rolled back:", await conn.fetchval("SELECT available FROM stock WHERE id = 7"))

        await reserve(conn, 10)
        print("committed:", await conn.fetchval("SELECT available FROM stock WHERE id = 7"))
        print("reservations:", await conn.fetchval("SELECT count(*) FROM reservation"))
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
