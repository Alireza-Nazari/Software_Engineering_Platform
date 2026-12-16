"""Run with Python 3.13, PyMongo 4.x, and a local MongoDB 8.0 server."""

import json
from typing import Any
from uuid import uuid4

from pymongo import TEXT, MongoClient


def main() -> None:
    with MongoClient[dict[str, Any]](
        "mongodb://127.0.0.1:27017", serverSelectionTimeoutMS=3000
    ) as client:
        database_name = "sea_special_text_" + uuid4().hex
        collection = client[database_name].articles
        try:
            collection.insert_many([
                {"_id": 1, "title": "Coffee guide", "body": "Quiet cafe"},
                {"_id": 2, "title": "Tea guide", "body": "Garden seating"},
                {"_id": 3, "title": "Bread guide", "body": "Bakery hours"},
                {"_id": 4, "title": "Coffee tea", "body": "Drinks menu"},
            ])
            collection.create_index(
                [("title", TEXT), ("body", TEXT)],
                name="article_words",
                default_language="english",
            )
            query = {"$text": {"$search": "coffee tea"}}
            exact = list(collection.find({"title": "Coffee"}, {"_id": 1}))
            assert exact == []
            print("whole-title matches:", exact)
            matches = list(collection.find(query, {"_id": 1}).sort("_id", 1))
            phrase = list(collection.find(
                {"$text": {"$search": '"quiet cafe"'}}, {"_id": 1}
            ).sort("_id", 1))
            assert matches == [{"_id": 1}, {"_id": 2}, {"_id": 4}]
            assert phrase == [{"_id": 1}]
            print("word matches:", json.dumps(matches))
            print("phrase matches:", json.dumps(phrase))
            prefix = list(collection.find({"$text": {"$search": "cof"}}, {"_id": 1}))
            assert prefix == []
            print("incomplete word matches:", prefix)

            ranked = list(collection.find(
                query, {"_id": 1, "score": {"$meta": "textScore"}}
            ).sort([("score", {"$meta": "textScore"}), ("_id", 1)]))
            assert [row["_id"] for row in ranked] == [4, 1, 2]
            assert ranked[0]["score"] > ranked[1]["score"] == ranked[2]["score"]
            print("ranked ids:", [row["_id"] for row in ranked])
            print("index names:", sorted(collection.index_information()))
        finally:
            client.drop_database(database_name)


if __name__ == "__main__":
    main()
