"""Run against a disposable PostgreSQL database using DATABASE_URL."""

import asyncio
import os

import asyncpg


async def main() -> None:
    pool = await asyncpg.create_pool(
        dsn=os.environ["DATABASE_URL"],
        min_size=1,
        max_size=1,
        timeout=3.0,
        command_timeout=2.0,
    )
    try:
        async with pool.acquire(timeout=1.0) as conn:
            first_pid = conn.get_server_pid()
            async with conn.transaction():
                await conn.execute("SET LOCAL statement_timeout = '1s'")
                await conn.execute(
                    "CREATE TEMP TABLE pool_notes (note text) ON COMMIT DROP"
                )
                await conn.execute("INSERT INTO pool_notes VALUES ($1)", "saved")
                count = await conn.fetchval("SELECT count(*) FROM pool_notes")
                assert count == 1
                print("inside transaction:", count)

            assert await conn.fetchval("SELECT to_regclass('pg_temp.pool_notes')") is None

            try:
                async with pool.acquire(timeout=0.05):
                    raise AssertionError("the only connection is already borrowed")
            except TimeoutError:
                print("second checkout timed out")

        try:
            async with pool.acquire(timeout=1.0) as conn:
                async with conn.transaction():
                    await conn.execute("CREATE TEMP TABLE failed_notes (note text)")
                    await conn.execute("INSERT INTO failed_notes VALUES ($1)", "discarded")
                    raise ValueError("cancel this unit of work")
        except ValueError:
            print("failed unit rolled back")

        async with pool.acquire(timeout=1.0) as conn:
            assert await conn.fetchval("SELECT to_regclass('pg_temp.failed_notes')") is None
            print("same session:", conn.get_server_pid() == first_pid)
            result = await conn.fetchval("SELECT 1")
            assert result == 1
            print("usable afterward:", result)
    finally:
        await asyncio.wait_for(pool.close(), timeout=5.0)


if __name__ == "__main__":
    asyncio.run(main())
