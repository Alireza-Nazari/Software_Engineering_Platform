"""Query synthetic points near the equator and inspect execution statistics."""

import json
from typing import Any
from uuid import uuid4

from pymongo import GEOSPHERE, MongoClient


def stage_names(node: object) -> set[str]:
    """Collect stage names without printing the many internal index bounds."""
    names: set[str] = set()
    if isinstance(node, dict):
        if isinstance(node.get("stage"), str):
            names.add(node["stage"])
        for value in node.values():
            names.update(stage_names(value))
    elif isinstance(node, list):
        for value in node:
            names.update(stage_names(value))
    return names


def main() -> None:
    with MongoClient[dict[str, Any]](
        "mongodb://127.0.0.1:27017", serverSelectionTimeoutMS=3000
    ) as client:
        database_name = "sea_special_geo_" + uuid4().hex
        database = client[database_name]
        collection = database.places
        try:
            collection.insert_many([
                {"_id": 1, "name": "Origin", "location": {"type": "Point", "coordinates": [0, 0]}},
                {"_id": 2, "name": "East", "location": {"type": "Point", "coordinates": [0.001, 0]}},
                {"_id": 3, "name": "Far", "location": {"type": "Point", "coordinates": [0.02, 0]}},
                {"_id": 4, "name": "Unknown"},
            ])
            collection.create_index([("location", GEOSPHERE)], name="place_position")
            query = {"location": {"$near": {
                "$geometry": {"type": "Point", "coordinates": [0, 0]},
                "$maxDistance": 500,
            }}}
            # Check the whole match set so limit(2) cannot hide a radius bug.
            matches = list(collection.find(query, {"_id": 0, "name": 1}))
            assert matches == [{"name": "Origin"}, {"name": "East"}]
            assert list(collection.find(query, {"_id": 0, "name": 1}).limit(2)) == matches
            print("nearby:", json.dumps(matches))
            plan = database.command("explain", {
                "find": "places", "filter": query, "limit": 2,
            }, verbosity="executionStats")
            print("plan stages (version-dependent):", sorted(stage_names(
                plan["queryPlanner"]["winningPlan"]
            )))
            stats = plan["executionStats"]
            assert stats["nReturned"] == 2
            print("counts (may vary):", {name: stats[name] for name in (
                "nReturned", "totalKeysExamined", "totalDocsExamined"
            )})
        finally:
            client.drop_database(database_name)


if __name__ == "__main__":
    main()
