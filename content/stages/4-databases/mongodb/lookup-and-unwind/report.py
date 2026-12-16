from fixtures import customer_lookup, sample_database, show

with sample_database() as db:
    rows = list(db.orders.aggregate([
        {"$match": {"status": "paid"}},
        {"$unwind": "$lines"},
        customer_lookup(),
        {"$unwind": {"path": "$customer", "preserveNullAndEmptyArrays": True}},
        {"$group": {
            "_id": {"id": "$customerId", "name": "$customer.name"},
            "lineCount": {"$sum": 1},
            "totalCents": {"$sum": {"$multiply": ["$lines.qty", "$lines.unitCents"]}},
        }},
        {"$project": {
            "_id": 0,
            "customerId": "$_id.id",
            "customerName": {"$ifNull": ["$_id.name", "Unknown"]},
            "lineCount": 1,
            "totalCents": 1,
        }},
        {"$sort": {"customerId": 1}},
    ]))
    assert rows == [
        {"customerId": "c1", "customerName": "Mina", "lineCount": 2, "totalCents": 1100},
        {"customerId": "c99", "customerName": "Unknown", "lineCount": 1, "totalCents": 200},
    ]
    show(rows)
