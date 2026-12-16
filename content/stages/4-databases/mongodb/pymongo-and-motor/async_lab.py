"""PyMongo Async: reserve stock with one conditional server-side update."""

import asyncio
import os
from typing import Any
from uuid import uuid4

from pymongo import AsyncMongoClient
from pymongo.asynchronous.collection import AsyncCollection


async def reserve(books: AsyncCollection[dict[str, Any]], book_id: str) -> bool:
    result = await books.update_one(
        {"_id": book_id, "stock": {"$gte": 1}},
        {"$inc": {"stock": -1}},
    )
    return result.modified_count == 1


async def main() -> None:
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    client: AsyncMongoClient[dict[str, Any]] = AsyncMongoClient(
        uri, timeoutMS=5000
    )
    try:
        await client.admin.command("ping")
        books = client["sea_driver_lab"]["books_" + uuid4().hex]
        try:
            await books.insert_one({"_id": "book-1", "title": "Orbit", "stock": 1})
            outcomes = await asyncio.gather(
                reserve(books, "book-1"), reserve(books, "book-1")
            )
            assert sum(outcomes) == 1
            print("successful reservations:", sum(outcomes))
            book = await books.find_one({"_id": "book-1"})
            assert book is not None and book["stock"] == 0
            print("remaining:", book["stock"])
            cursor = books.find({}, {"_id": 0, "title": 1}).sort("_id", 1).limit(5)
            titles: list[str] = []
            try:
                async for row in cursor:
                    titles.append(row["title"])
            finally:
                await cursor.close()
            print("titles:", titles)
        finally:
            await books.drop()
    finally:
        await client.close()


if __name__ == "__main__":
    asyncio.run(main())
