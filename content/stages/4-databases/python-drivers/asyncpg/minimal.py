import asyncio
import os

import asyncpg


async def main() -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL"], timeout=5, command_timeout=5)
    try:
        value = await conn.fetchval("SELECT $1::integer + 1", 41)
        print(value)
        print(await conn.fetchval("SELECT NULL::integer"))
        print(await conn.fetchrow("SELECT 1 WHERE false"))
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
