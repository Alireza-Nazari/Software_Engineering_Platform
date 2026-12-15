import asyncio
import os

import asyncpg


async def main() -> None:
    conn = await asyncpg.connect(
        os.environ["DATABASE_URL"], timeout=5, command_timeout=5,
    )
    try:
        try:
            await conn.fetchval("SELECT %s::integer", (7,))
        except asyncpg.PostgresSyntaxError:
            print("placeholder: PostgresSyntaxError")
        print("bound value:", await conn.fetchval("SELECT $1::integer", 7))

        await conn.execute("CREATE TEMP TABLE probe (id integer)")
        print("execute:", await conn.execute("INSERT INTO probe VALUES (1) RETURNING id"))
        print("fetchval:", await conn.fetchval("INSERT INTO probe VALUES (2) RETURNING id"))

        # Waiting for both outcomes keeps the first query alive until it finishes.
        outcomes = await asyncio.gather(
            conn.fetchval("SELECT pg_sleep(0.01)"),
            conn.fetchval("SELECT 10"),
            return_exceptions=True,
        )
        print("overlap:", [type(item).__name__ for item in outcomes])
        print("after cleanup:", await conn.fetchval("SELECT 10"))
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
