"""Run against a disposable MongoDB database; never use production credentials."""

import os
from typing import Any
from uuid import uuid4

from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError


def main() -> None:
    uri = os.environ.get("MONGODB_URI", "mongodb://127.0.0.1:27017")
    client: MongoClient[dict[str, Any]] = MongoClient(
        uri, timeoutMS=5000
    )
    with client:
        client.admin.command("ping")
        books = client["sea_driver_lab"]["books_" + uuid4().hex]
        try:
            inserted = books.insert_one({"_id": "book-1", "title": "Orbit", "stock": 2})
            print("inserted:", inserted.inserted_id)
            found = books.find_one({"_id": "book-1"}, {"_id": 0, "title": 1})
            print("found:", found)
            changed = books.update_one({"_id": "book-1"}, {"$set": {"stock": 3}})
            repeated = books.update_one({"_id": "book-1"}, {"$set": {"stock": 3}})
            print("first update:", changed.matched_count, changed.modified_count)
            print("same update:", repeated.matched_count, repeated.modified_count)
            with books.find({}, {"_id": 0, "title": 1}).sort("_id", 1).limit(5) as cursor:
                print("titles:", [book["title"] for book in cursor])
            try:
                books.insert_one({"_id": "book-1", "title": "Duplicate"})
            except DuplicateKeyError:
                print("duplicate rejected")
            print("deleted:", books.delete_one({"_id": "book-1"}).deleted_count)
            print("missing:", books.find_one({"_id": "book-1"}))
        finally:
            books.drop()


if __name__ == "__main__":
    main()
