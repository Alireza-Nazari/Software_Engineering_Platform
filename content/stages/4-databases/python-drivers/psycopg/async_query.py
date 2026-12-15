"""The synchronous query expressed with Psycopg's asyncio interface."""

import asyncio
import os

import psycopg
from psycopg.rows import dict_row


async def main() -> None:
    async with await psycopg.AsyncConnection.connect(
        os.environ["DATABASE_URL"], row_factory=dict_row
    ) as conn:
        async with conn.cursor() as cur:
            await cur.execute(
                "SELECT %s::text AS label, %s::int AS reading", ("O'Brien", 12)
            )
            row = await cur.fetchone()
            assert row is not None
            print(row["label"], row["reading"])
            print(await cur.fetchone())
        print("cursor closed:", cur.closed)
    print("connection closed:", conn.closed)


if __name__ == "__main__":
    asyncio.run(main())
