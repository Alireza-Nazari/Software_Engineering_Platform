from fixtures import customer_lookup, sample_database

with sample_database() as db:
    prefixes = {
        "input": [],
        "lookup": [customer_lookup()],
        "default": [customer_lookup(), {"$unwind": "$customer"}],
        "preserved": [customer_lookup(), {"$unwind": {
            "path": "$customer", "preserveNullAndEmptyArrays": True,
        }}],
    }
    for name, prefix in prefixes.items():
        rows = list(db.orders.aggregate(prefix + [{"$sort": {"_id": 1}}]))
        print(name, len(rows), [row["_id"] for row in rows])
