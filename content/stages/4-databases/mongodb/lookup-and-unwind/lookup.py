from fixtures import sample_database, show

with sample_database() as db:
    rows = list(db.orders.aggregate([
        {"$lookup": {
            "from": "customers",
            "localField": "customerId",
            "foreignField": "_id",
            "as": "customer",
        }},
        {"$project": {"_id": 1, "customer.name": 1}},
        {"$sort": {"_id": 1}},
    ]))
    assert len(rows) == 4
    assert rows[1] == {"_id": "o2", "customer": []}
    show(rows)
