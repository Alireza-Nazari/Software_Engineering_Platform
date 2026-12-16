"""Legacy Motor example, using a fresh collection on each run."""

import asyncio
import os
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorClient


async def main() -> None:
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    client: AsyncIOMotorClient[dict[str, Any]] = AsyncIOMotorClient(
        uri, timeoutMS=5000
    )
    try:
        await client.admin.command("ping")
        books = client["sea_driver_lab"]["books_" + uuid4().hex]
        try:
            await books.insert_one({"_id": "book-1", "title": "Orbit", "stock": 2})
            found = await books.find_one({"_id": "book-1"}, {"_id": 0, "title": 1})
            print("found:", found)
            result = await books.update_one({"_id": "book-1"}, {"$inc": {"stock": -1}})
            print("updated:", result.matched_count, result.modified_count)
            cursor = books.find({}, {"_id": 0, "title": 1}).sort("_id", 1).limit(5)
            titles: list[str] = []
            try:
                async for book in cursor:
                    titles.append(book["title"])
            finally:
                await cursor.close()
            print("titles:", titles)
            print("deleted:", (await books.delete_one({"_id": "book-1"})).deleted_count)
        finally:
            await books.drop()
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())
