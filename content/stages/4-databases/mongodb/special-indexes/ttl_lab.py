"""Inspect TTL metadata and safe reads without assuming a cleanup deadline."""

from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from pymongo import ASCENDING, MongoClient


def main() -> None:
    with MongoClient[dict[str, Any]](
        "mongodb://127.0.0.1:27017", serverSelectionTimeoutMS=3000, tz_aware=True
    ) as client:
        database_name = "sea_special_ttl_" + uuid4().hex
        collection = client[database_name].sessions
        try:
            collection.create_index(
                [("expiresAt", ASCENDING)], name="session_expiry", expireAfterSeconds=0
            )
            collection.insert_many([
                {"_id": 1, "expiresAt": datetime(2000, 1, 1, tzinfo=UTC)},
                {"_id": 2, "expiresAt": datetime(2100, 1, 1, tzinfo=UTC)},
                {"_id": 3, "expiresAt": "2000-01-01T00:00:00Z"},
                {"_id": 4},
            ])
            now = datetime.now(UTC)
            valid = list(collection.find(
                {"expiresAt": {"$gt": now}}, {"_id": 1}
            ).sort("_id", 1))
            assert valid == [{"_id": 2}]
            print("usable sessions:", valid)
            session = collection.find_one({"_id": 2})
            assert session is not None
            deadline = session["expiresAt"]
            assert isinstance(deadline, datetime)
            assert deadline.utcoffset() is not None
            print("decoded deadline:", deadline.isoformat())
            info = collection.index_information()["session_expiry"]
            assert info["expireAfterSeconds"] == 0
            print("expireAfterSeconds:", info["expireAfterSeconds"])
            types = list(collection.aggregate([
                {"$match": {"_id": {"$in": [2, 3, 4]}}},
                {"$project": {"fieldType": {"$type": "$expiresAt"}}},
                {"$sort": {"_id": 1}},
            ]))
            assert [row["fieldType"] for row in types] == ["date", "string", "missing"]
            print("stored types:", types)
            print("expired date still stored (varies):", collection.count_documents({"_id": 1}))
        finally:
            client.drop_database(database_name)


if __name__ == "__main__":
    main()
