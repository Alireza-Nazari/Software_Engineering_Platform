from fixtures import sample_database, show

with sample_database() as db:
    rows = list(db.orders.aggregate([
        {"$match": {"_id": "o1"}},
        {"$unwind": {"path": "$lines", "includeArrayIndex": "lineIndex"}},
        {"$lookup": {
            "from": "inventory",
            "let": {"wantedSku": "$lines.sku", "needed": "$lines.qty"},
            "pipeline": [
                {"$match": {"$expr": {"$and": [
                    {"$eq": ["$sku", "$$wantedSku"]},
                    {"$gte": ["$inStock", "$$needed"]},
                ]}}},
                {"$sort": {"warehouse": 1, "_id": 1}},
                {"$project": {"_id": 0, "warehouse": 1}},
            ],
            "as": "offers",
        }},
        {"$project": {"_id": 0, "lineIndex": 1, "lines.sku": 1, "offers": 1}},
        {"$sort": {"lineIndex": 1}},
    ]))
    assert rows == [
        {"lineIndex": 0, "lines": {"sku": "pencil"},
         "offers": [{"warehouse": "A"}, {"warehouse": "B"}]},
        {"lineIndex": 1, "lines": {"sku": "notebook"},
         "offers": [{"warehouse": "A"}]},
    ]
    show(rows)
