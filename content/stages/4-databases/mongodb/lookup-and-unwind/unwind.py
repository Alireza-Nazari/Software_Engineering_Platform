from fixtures import customer_lookup, sample_database, show

with sample_database() as db:
    rows = list(db.orders.aggregate([
        customer_lookup(),
        {"$unwind": {
            "path": "$customer",
            "preserveNullAndEmptyArrays": True,
        }},
        {"$project": {
            "_id": 1,
            "customerName": {"$ifNull": ["$customer.name", "Unknown"]},
        }},
        {"$sort": {"_id": 1}},
    ]))
    assert len(rows) == 4
    assert rows[1] == {"_id": "o2", "customerName": "Unknown"}
    show(rows)
