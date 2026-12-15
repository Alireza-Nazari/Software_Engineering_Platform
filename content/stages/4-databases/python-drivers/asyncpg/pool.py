import asyncio
import os

import asyncpg


async def lookup(pool: asyncpg.Pool, number: int) -> int:
    async with pool.acquire(timeout=2) as conn:
        value = await conn.fetchval("SELECT $1::integer * 2", number)
        if not isinstance(value, int):
            raise TypeError("expected an integer")
        return value


async def main() -> None:
    async with asyncpg.create_pool(
        os.environ["DATABASE_URL"],
        min_size=1,
        max_size=2,
        timeout=5,
        command_timeout=5,
    ) as pool:
        results = await asyncio.gather(lookup(pool, 3), lookup(pool, 5), lookup(pool, 8))
        print(results)


if __name__ == "__main__":
    asyncio.run(main())
