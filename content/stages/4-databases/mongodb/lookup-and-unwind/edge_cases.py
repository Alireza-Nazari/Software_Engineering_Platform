"""Check unwind shapes and equality-lookup boundaries on the real server."""

from bson import ObjectId

from fixtures import sample_database

with sample_database() as db:
    db.shapes.insert_many([
        {"_id": "array", "value": ["A", "B"]},
        {"_id": "empty", "value": []},
        {"_id": "missing"},
        {"_id": "null", "value": None},
        {"_id": "scalar", "value": "solo"},
        {"_id": "object", "value": {"name": "Mina"}},
        {"_id": "array-null", "value": [None]},
    ])
    for preserve in (False, True):
        rows = list(db.shapes.aggregate([
            {"$unwind": {"path": "$value", "includeArrayIndex": "position",
                         "preserveNullAndEmptyArrays": preserve}},
            {"$sort": {"_id": 1, "position": 1}},
        ]))
        print("preserve:", preserve, "count:", len(rows))
        for row in rows:
            print(row["_id"], repr(row.get("value", "<absent>")), row["position"])

    identifier = ObjectId("000000000000000000000001")
    db.candidates.insert_many([
        {"_id": "first", "key": "c1"},
        {"_id": "second", "key": "c1"},
        {"_id": "missing"},
        {"_id": "null", "key": None},
        {"_id": "object-id", "key": identifier},
        {"_id": "number", "key": 7.0},
    ])
    db.keys.insert_many([
        {"_id": "array-key", "key": ["c1", "c1"]},
        {"_id": "duplicate-key", "key": "c1", "matches": "replaced"},
        {"_id": "missing-key"},
        {"_id": "numeric-key", "key": 7},
        {"_id": "object-id-key", "key": identifier},
        {"_id": "text-key", "key": str(identifier)},
    ])
    joined = db.keys.aggregate([
        {"$lookup": {"from": "candidates", "localField": "key",
                     "foreignField": "key", "as": "matches"}},
        {"$sort": {"_id": 1}},
    ])
    for row in joined:
        # Lookup array order is not guaranteed; sort IDs for display.
        print(row["_id"], sorted(match["_id"] for match in row["matches"]))
