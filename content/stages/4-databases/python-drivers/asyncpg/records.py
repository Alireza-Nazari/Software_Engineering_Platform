import asyncio
import json
import os

import asyncpg


async def main() -> None:
    conn = await asyncpg.connect(os.environ["DATABASE_URL"], timeout=5, command_timeout=5)
    try:
        await conn.execute(
            "CREATE TEMP TABLE task (id integer PRIMARY KEY, title text, data jsonb)"
        )
        status = await conn.execute(
            "INSERT INTO task VALUES ($1, $2, $3::jsonb)",
            7, "Mina's checklist", json.dumps({"done": False}),
        )
        print(status)
        row = await conn.fetchrow("SELECT id, title, data FROM task WHERE id = $1", 7)
        assert row is not None
        print(row[0], row["title"])
        print(type(row["data"]).__name__, json.loads(row["data"])["done"])
        rows = await conn.fetch("SELECT id FROM task ORDER BY id")
        print([record["id"] for record in rows])

        statement = await conn.prepare("SELECT title FROM task WHERE id = $1")
        print("parameter types:", [kind.name for kind in statement.get_parameters()])
        print("result types:", [attr.type.name for attr in statement.get_attributes()])
        print(await statement.fetchval(7))
        async with conn.transaction():
            async for record in conn.cursor("SELECT id FROM task ORDER BY id"):
                print("cursor:", record["id"])
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(main())
